"""Report shop worker on the VPS. systemd runs `once` every minute and `daily` once a day.

    python tools/shop/worker.py once | daily | retry <order id> | resend <email>

Logs go to stdout (journald): order id, step, status, seconds, tokens, cost. Never a name,
email, birth date, time or town. Settings: tools/shop/config.py, docs/SHOP-VPS-SETUP.md.
"""
import json
import os
import signal
import subprocess
import sys
import tempfile
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

HERE = Path(__file__).resolve().parent
REPORT = HERE.parent / "report"
for p in (HERE, REPORT):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))

import build_report  # noqa: E402
import config  # noqa: E402
import pipeline  # noqa: E402
import six_ai  # noqa: E402
import six_text  # noqa: E402
import themes  # noqa: E402
import validate  # noqa: E402
from api import Queue, QueueError  # noqa: E402
import sender  # noqa: E402
from sender import Sender, SenderError  # noqa: E402

FACTS_MJS = REPORT / "facts.mjs"
ENGINE_CLI = HERE.parent.parent / "engines" / "src" / "cli.ts"
LIBRARY = REPORT / "library.json"
PRICES = json.loads((HERE / "prices.json").read_text(encoding="utf-8"))
LOCK = Path(tempfile.gettempdir()) / "cosmic-report.lock"
TMP_PREFIX = "cosmic-report-"


class Terminated(Exception):
    """systemd stopped the worker (SIGTERM). Raised so the order still ends as FAILED + alert."""

    def __str__(self):
        return "worker was stopped (time limit or shutdown)"


def on_sigterm(signum, frame):
    raise Terminated()


SAFE_ERRORS = (pipeline.PipelineError, QueueError, SenderError, Terminated)


@dataclass
class Deps:
    queue: object
    sender: object
    cfg: config.Config
    run_node: Callable  # run_node([script, *args]) raises on a non-zero exit
    ai: Callable  # ai(facts) -> (content, [pipeline.Usage])
    log: Callable  # log(line)
    six_ai: Callable = None  # six_ai(six_sources) -> (content, [pipeline.Usage]); report_kind "six" only


def email_name(name):
    """The name in emails and in the PDF: each word starts with a capital letter ("michał" -> "Michał")."""
    return " ".join(w[:1].upper() + w[1:] for w in name.split(" "))


def cost(usage):
    total = 0.0
    for u in usage:
        if u.model not in PRICES:
            return None
        p_in, p_out = PRICES[u.model]
        # Prompt cache: a write costs 1.25 x the input price, a read 0.1 x.
        total += ((u.input_tokens + 1.25 * u.cache_write + 0.1 * u.cache_read) * p_in + u.output_tokens * p_out) / 1e6
    return total


def log_step(d, order_id, step, ok, t0, usage=()):
    c = cost(usage)
    tin = sum(u.input_tokens + u.cache_write + u.cache_read for u in usage)
    tout = sum(u.output_tokens for u in usage)
    d.log(f"order={order_id} step={step} status={'ok' if ok else 'fail'} secs={time.monotonic() - t0:.1f} "
          f"in={tin} out={tout} cost={'na' if c is None else f'{c:.4f}'}")


def reason_of(step, e):
    """Short failure reason with no customer data: our own error texts, else the error type only."""
    e = getattr(e, "cause", e)
    return f"{step}: {e}" if isinstance(e, SAFE_ERRORS) else f"{step}: {type(e).__name__}"


def process(order, d):
    oid = order["id"]
    step = "start"
    t0 = time.monotonic()
    try:
        with tempfile.TemporaryDirectory(prefix=TMP_PREFIX) as tmp:
            tmp = Path(tmp)
            step, t0 = "facts", time.monotonic()
            b = order["birth"]
            inp = {"name": email_name(order["name"]), "date": b["date"], "time": b["time"], "place": b["place"], "lat": b["lat"],
                   "lon": b["lon"], "tz": b["tz"], "fold": b.get("fold"), "sure": b.get("sure", 0)}
            (tmp / "input.json").write_text(json.dumps(inp, ensure_ascii=False), encoding="utf-8")
            d.run_node([str(FACTS_MJS), str(tmp / "input.json"), str(tmp / "facts.json")])
            facts = json.loads((tmp / "facts.json").read_text(encoding="utf-8"))
            log_step(d, oid, step, True, t0)

            if d.cfg.report_kind == "six":
                pdf = six_steps(order, d, tmp, facts, inp)
            else:
                step, t0 = "ai", time.monotonic()
                trace = debug_trace(d.cfg.debug_dir, oid)
                content, usage = d.ai(facts, trace=trace) if trace else d.ai(facts)
                log_step(d, oid, step, True, t0, usage)

                step, t0 = "pdf", time.monotonic()
                pdf = tmp / "report.pdf"
                build_report.build(facts, content, str(pdf))
                log_step(d, oid, step, True, t0)

            step, t0 = "upload", time.monotonic()
            url = d.queue.upload(oid, pdf.read_bytes())
            log_step(d, oid, step, True, t0)

        step, t0 = "email", time.monotonic()
        d.sender.send(d.cfg.sender_tpl_ready, order["email"], {"name": email_name(order["name"]), "url": url}, attach_url=url,
                      **attach_kw(d))
        log_step(d, oid, step, True, t0)

        step, t0 = "status", time.monotonic()
        d.queue.status(oid, "delivered")
        log_step(d, oid, step, True, t0)
    except Exception as e:  # every failure ends as FAILED + owner alert, never silent
        step = getattr(e, "step", step)
        log_step(d, oid, step, False, t0, getattr(e, "usage", ()))
        fail(order, reason_of(step, e), d, customer_mail=step not in ("status",))


def attach_kw(d):
    """The PDF's file name in the email: the six-system reading has its own."""
    return {"attach_name": sender.SIX_ATTACHMENT_NAME} if d.cfg.report_kind == "six" else {}


class StepError(Exception):
    """An error inside six_steps that knows its own step, so the log and the alert name it."""

    def __init__(self, step, e):
        super().__init__(str(e))
        self.step, self.usage, self.cause = step, getattr(e, "usage", ()), e


def six_steps(order, d, tmp, facts, inp):
    """Six-system reading: engines -> six_text (approved texts) -> AI (Western + summary + years) -> PDF."""
    oid = order["id"]
    step, t0 = "engines", time.monotonic()
    try:
        # numerology reads the full name at birth; older orders only have the printed name
        eng = {**inp, "name": order.get("birthName") or inp["name"], "gender": order["birth"].get("gender"),
               "options": {"anchorYear": time.gmtime().tm_year}}
        eng.pop("sure", None)
        (tmp / "engine-input.json").write_text(json.dumps(eng, ensure_ascii=False), encoding="utf-8")
        d.run_node([str(ENGINE_CLI), str(tmp / "engine-input.json"), str(tmp / "reading.json")])
        reading = json.loads((tmp / "reading.json").read_text(encoding="utf-8"))
        log_step(d, oid, step, True, t0)

        step, t0 = "text", time.monotonic()
        lib = six_text.load_library()  # refuses texts the owner has not approved
        printed = six_text.assemble(reading, lib)
        tags = themes.load_tags()
        sources = six_ai.sources(reading, lib, tags)
        shared = six_ai.shared_table(reading, lib, tags)
        log_step(d, oid, step, True, t0)

        step, t0 = "ai", time.monotonic()
        trace = debug_trace(d.cfg.debug_dir, oid)
        kw = {"trace": trace} if trace else {}
        western, u1 = d.ai(facts, **kw)
        log_step(d, oid, "ai-western", True, t0, u1)
        t0 = time.monotonic()
        six, u2 = d.six_ai(sources, **kw)
        log_step(d, oid, "ai-six", True, t0, u2)

        step, t0 = "pdf", time.monotonic()
        bundle = {"printed": printed, "western": western, "six": six, "shared": shared}
        (tmp / "reading-content.json").write_text(json.dumps(bundle, ensure_ascii=False), encoding="utf-8")
        build_six = getattr(build_report, "build_six", None)
        if build_six is None:  # handoff step 4: the new PDF layout
            raise pipeline.PipelineError("pdf: the six-system PDF layout is not built yet")
        pdf = tmp / "report.pdf"
        build_six(facts, bundle, str(pdf))
        log_step(d, oid, step, True, t0)
        return pdf
    except Exception as e:
        raise StepError(step, e) from e


def debug_trace(debug_dir, order_id):
    """Optional private file with the AI text of one order, for finding why the checker fails.
    Only when DEBUG_DIR is set. Mode 600, never in a log, an alert or git. Deleted after 7 days."""
    if not debug_dir:
        return None
    folder = Path(debug_dir)
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"{order_id}.txt"
    path.write_text("", encoding="utf-8")
    os.chmod(path, 0o600)

    def trace(title, text):
        with path.open("a", encoding="utf-8") as f:
            f.write(f"===== {title} =====\n{text}\n\n")

    return trace


def clean_debug(debug_dir, max_age=7 * 86400):
    if not debug_dir or not Path(debug_dir).is_dir():
        return
    for p in Path(debug_dir).glob("*.txt"):
        if time.time() - p.stat().st_mtime > max_age:
            p.unlink(missing_ok=True)


def owner_alert(d, text):
    """Email the owner. If Sender fails, park the alert in R2 so the next run sends it."""
    try:
        d.sender.send(d.cfg.sender_tpl_alert, d.cfg.owner_alert_email, {"text": text})
    except Exception as e:
        d.log(f"step=alert status=fail err={type(e).__name__}")
        try:
            d.queue.alert(text)
        except Exception as e2:
            d.log(f"step=alert-park status=fail err={type(e2).__name__}")


def delay_mail(d, order):
    """The calm "being finished by hand" email, once per order."""
    if order.get("delayMailSent"):
        return
    try:
        d.sender.send(d.cfg.sender_tpl_delay, order["email"], {"name": email_name(order["name"])})
        d.queue.status(order["id"], delayMailSent=True)
    except Exception as e:
        d.log(f"order={order['id']} step=delay-mail status=fail err={type(e).__name__}")


def fail(order, reason, d, customer_mail=True):
    oid = order["id"]
    try:
        d.queue.status(oid, "failed", reason=reason)
    except Exception as e:  # keep going: the alert matters most
        d.log(f"order={oid} step=fail-status status=fail err={type(e).__name__}")
    owner_alert(d, f"Order {oid} needs a look: {reason}")
    if customer_mail:
        delay_mail(d, order)


def acquire_lock(path):
    """Open and lock `path` without waiting. Returns a handle, or None if another run holds it."""
    f = open(path, "a+")
    try:
        if os.name == "nt":
            import msvcrt
            msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        f.close()
        return None
    return f


def release_lock(f):
    if os.name == "nt":
        import msvcrt
        f.seek(0)
        msvcrt.locking(f.fileno(), msvcrt.LK_UNLCK, 1)
    f.close()


def clean_old_temp(max_age=3600):
    now = time.time()
    for p in Path(tempfile.gettempdir()).glob(TMP_PREFIX + "*"):
        if p.is_dir() and now - p.stat().st_mtime > max_age:
            import shutil
            shutil.rmtree(p, ignore_errors=True)


def forward_inbox(d):
    """Send parked alerts, waitlist sign-ups and claim links on. Only what really went out is acked (deleted),
    so nothing is lost while Sender.net is down; it is tried again next minute."""
    box = d.queue.inbox()
    done, failed = [], 0
    for a in box.get("alerts", []):
        try:
            d.sender.send(d.cfg.sender_tpl_alert, d.cfg.owner_alert_email, {"text": a["text"]})
            done.append(a["key"])
        except Exception:
            failed += 1
    polar = 0
    for w in box.get("waitlist", []):
        try:
            if w.get("list") == "polar":  # town past 66 degrees: you may contact them later
                d.sender.add_to_group(w["email"], d.cfg.sender_polar_group, fields={"town": w.get("town", "")})
                polar += 1
            else:
                d.sender.add_to_group(w["email"], d.cfg.sender_waitlist_group)
            done.append(w["key"])
        except Exception:
            failed += 1
    for c in box.get("claims", []):  # paid on Payhip before filling in the form: send the one-time form link
        try:
            url = f"{d.cfg.shop_base_url}/report/?claim={c['token']}"
            d.sender.send(d.cfg.sender_tpl_claim, c["email"], {"url": url})
            done.append(c["key"])
        except Exception:
            failed += 1
    if failed:
        d.log(f"step=inbox status=fail count={failed}")
    if done:
        d.queue.ack(done)
    if polar:
        owner_alert(d, f"{polar} new far-north sign-up(s): people who could not order because their town is past "
                       "66 degrees. See the far-north waitlist group in Sender.net.")


def once(d, lock_path=LOCK):
    handle = acquire_lock(lock_path)
    if handle is None:
        return "locked"
    try:
        clean_old_temp()
        try:
            forward_inbox(d)
        except Exception as e:  # a broken inbox must not stop paid orders
            d.log(f"step=inbox status=fail err={type(e).__name__}")
        work = d.queue.next()
        if work:
            for o in work.get("failedNow", []):  # failed on Cloudflare (lease expired 3 times)
                delay_mail(d, o)
            if work.get("order"):
                process(work["order"], d)
        return "done"
    finally:
        release_lock(handle)


def daily(d):
    counts = d.queue.cleanup()
    clean_debug(d.cfg.debug_dir)
    d.log("step=cleanup status=ok " + " ".join(f"{k}={v}" for k, v in counts.items()))
    if not d.cfg.feedback_form_url:
        return
    for o in d.queue.feedback_due():
        try:
            d.sender.send(d.cfg.sender_tpl_feedback, o["email"], {"name": email_name(o["name"]), "form": d.cfg.feedback_form_url})
            d.queue.status(o["id"], feedbackSent=True)
            d.log(f"order={o['id']} step=feedback status=ok")
        except Exception as e:
            d.log(f"order={o['id']} step=feedback status=fail err={type(e).__name__}")


def resend(d, email):
    found = d.queue.delivered(email)
    for o in found:
        d.sender.send(d.cfg.sender_tpl_ready, email, {"name": email_name(o["name"]), "url": o["url"]}, attach_url=o["url"],
                      **attach_kw(d))
        d.log(f"order={o['id']} step=resend status=ok")
    return len(found)


def real_deps():
    import requests
    cfg = config.load()
    http = requests.Session()
    client = pipeline.AnthropicClient(cfg.anthropic_api_key)
    library = json.loads(LIBRARY.read_text(encoding="utf-8"))
    models = {"writer": cfg.model_writer, "checker": cfg.model_checker}

    def run_node(args):
        r = subprocess.run(["node", *args], capture_output=True, text=True, timeout=300)
        if r.returncode != 0:
            # stderr can hold input values: keep only our own known message and the script name
            known = "local time is ambiguous" if "ambiguous" in r.stderr else "local time is missing" \
                if "missing" in r.stderr else f"node exit {r.returncode}"
            raise pipeline.PipelineError(f"{Path(args[0]).name}: {known}")

    six = cfg.report_kind == "six"
    western_check = (lambda f, c: validate.check(f, c, validate.SIX_WESTERN)) if six else validate.check

    return Deps(queue=Queue(cfg.shop_base_url, cfg.worker_secret, http), sender=Sender(cfg.sender_api_token, http),
                cfg=cfg, run_node=run_node,
                ai=lambda facts, trace=None: pipeline.run_ai(facts, library, client, models, check=western_check,
                                                             trace=trace),
                six_ai=lambda src, trace=None: pipeline.run_six_ai(src, client, models, check=six_ai.check, trace=trace),
                log=lambda line: print(line, flush=True))


def main(argv):
    commands = ("once", "daily", "retry", "resend")
    if not argv or argv[0] not in commands or (argv[0] in commands[2:] and len(argv) < 2):
        print(__doc__)
        return 2
    d = real_deps()
    cmd = argv[0]
    if cmd == "once":
        signal.signal(signal.SIGTERM, on_sigterm)
        once(d)
    elif cmd == "daily":
        daily(d)
    elif cmd == "retry":
        d.queue.retry(argv[1])
        print(f"order {argv[1]} is back in the queue")
    else:
        n = resend(d, argv[1])
        print("sent again" if n else "no delivered order in the last 30 days")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
