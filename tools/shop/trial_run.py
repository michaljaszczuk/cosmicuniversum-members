"""One real AI run of the six-system reading on a made-up test birth. For the owner to read the AI text.

    ANTHROPIC_API_KEY=... python tools/shop/trial_run.py <out_dir> [--draft]

Runs facts.mjs + engines -> six_text -> Western AI (Prompt 1+2) -> six AI (Prompt 3+4), the same
steps as worker.py with REPORT_KIND=six, without a queue, a PDF or an email. Writes
<out_dir>/trial.json (everything) and <out_dir>/trial.txt (the AI text, for reading), and prints
the cost. --draft allows draft texts (the theme tags before the owner approves them).
"""
import json
import os
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
for p in (HERE, HERE.parent / "report"):
    sys.path.insert(0, str(p))

import pipeline  # noqa: E402
import six_ai  # noqa: E402
import six_text  # noqa: E402
import themes  # noqa: E402
import validate  # noqa: E402
import worker  # noqa: E402

# Made-up birth, not a customer.
BIRTH = {"name": "Alexandra Maria Nowak", "gender": "female", "date": "1990-05-17", "time": "14:25",
         "place": "Krakow", "lat": 50.0614, "lon": 19.9366, "tz": "Europe/Warsaw"}


def text_of(content):
    out = []
    for sec in content["sections"]:
        out.append(f"\n[{sec['id']}]")
        out += [s["text"] for s in sec["sentences"]]
    return "\n".join(out)


def main(out_dir, draft):
    key = os.environ.get("ANTHROPIC_API_KEY")
    if not key:
        sys.exit("ANTHROPIC_API_KEY is not set")
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    (out / "in.json").write_text(json.dumps({**BIRTH, "sure": 0}), encoding="utf-8")
    subprocess.run(["node", str(worker.FACTS_MJS), str(out / "in.json"), str(out / "facts.json")], check=True)
    (out / "engine-in.json").write_text(json.dumps({**BIRTH, "options": {"anchorYear": time.gmtime().tm_year}}),
                                        encoding="utf-8")
    subprocess.run(["node", str(worker.ENGINE_CLI), str(out / "engine-in.json"), str(out / "reading.json")],
                   check=True, cwd=ROOT)
    facts = json.loads((out / "facts.json").read_text(encoding="utf-8"))
    reading = json.loads((out / "reading.json").read_text(encoding="utf-8"))
    lib = six_text.load_library(require_approved=not draft)
    printed = six_text.assemble(reading, lib)
    sources = six_ai.sources(reading, lib, themes.load_tags(require_approved=not draft))

    client = pipeline.AnthropicClient(key)
    models = {"writer": os.environ.get("MODEL_WRITER", "claude-sonnet-5-5"),
              "checker": os.environ.get("MODEL_CHECKER", "claude-sonnet-5-5")}
    log = []
    trace = lambda title, text: log.append(f"--- {title}\n{text}")  # noqa: E731
    t0 = time.monotonic()
    western, u1 = pipeline.run_ai(facts, json.loads(worker.LIBRARY.read_text(encoding="utf-8")), client, models,
                                  check=lambda f, c: validate.check(f, c, validate.SIX_WESTERN), trace=trace)
    t1 = time.monotonic()
    (out / "western.json").write_text(json.dumps(western, ensure_ascii=False, indent=1), encoding="utf-8")
    try:
        six, u2 = pipeline.run_six_ai(sources, client, models, check=lambda s, c: six_ai.check(s, c, lib),
                                      trace=trace)
    finally:  # keep the trace when the six part fails, to see which sentences the validator refused
        (out / "trial-trace.txt").write_text("\n".join(log), encoding="utf-8")
        (out / "sources.json").write_text(json.dumps(sources, ensure_ascii=False, indent=1), encoding="utf-8")
    t2 = time.monotonic()

    (out / "trial.json").write_text(json.dumps({"printed": printed, "western": western, "six": six,
                                                "sources": sources}, ensure_ascii=False, indent=1), encoding="utf-8")
    (out / "trial-trace.txt").write_text("\n".join(log), encoding="utf-8")
    txt = ("SUMMARY AND YEARLY THEMES (Prompt 3)\n" + text_of(six) +
           "\n\n\nWESTERN SECTION (Prompt 1)\n" + text_of(western))
    (out / "trial.txt").write_text(txt, encoding="utf-8")
    print(txt)
    for name, u, secs in (("western", u1, t1 - t0), ("six", u2, t2 - t1)):
        c = worker.cost(u)
        print(f"\n{name}: {len(u)} calls, {secs:.0f} s, cost {'n/a' if c is None else f'${c:.3f}'}")
    print(f"\nFiles: {out}/trial.txt, trial.json, trial-trace.txt")


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) != 1:
        sys.exit(__doc__)
    main(args[0], "--draft" in sys.argv)
