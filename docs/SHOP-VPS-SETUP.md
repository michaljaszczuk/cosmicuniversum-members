# Report shop: VPS setup

This guide sets up the report worker on your Ubuntu VPS. Run each command in the VPS terminal (SSH).
Lines that start with `sudo` need your admin password.

The worker never gets calls from outside. It asks cosmicuniversum.com for paid orders every minute.

## 1. Install the programs

```bash
sudo apt update
sudo apt install -y git python3 python3-venv curl
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
python3 --version   # must be 3.12 or newer
node --version      # must be 20 or newer
```

## 2. Make a user and get the code

```bash
sudo useradd --system --create-home --home-dir /opt/cosmic --shell /usr/sbin/nologin cosmic
sudo -u cosmic git clone https://github.com/<your-account>/<your-repo>.git /opt/cosmic/repo
sudo -u cosmic git -C /opt/cosmic/repo checkout feat/chart-tools   # or master after the merge
sudo -u cosmic python3 -m venv /opt/cosmic/venv
sudo -u cosmic /opt/cosmic/venv/bin/pip install -r /opt/cosmic/repo/tools/shop/requirements.txt
```

## 3. Put the secrets on the VPS

Never paste a key into chat, email or git. Type it only here.

```bash
sudo install -d -m 700 /etc/cosmic-report
sudo install -m 600 /dev/null /etc/cosmic-report/env
sudo nano /etc/cosmic-report/env
```

Write these lines in the file (one per line, no spaces around `=`), then save with Ctrl+O, Enter, Ctrl+X:

```
ANTHROPIC_API_KEY=...
WORKER_SECRET=...            (the same value as the Cloudflare secret WORKER_SECRET)
SENDER_API_TOKEN=...
OWNER_ALERT_EMAIL=...        (where order alerts go)
SENDER_TPL_READY=...         (Sender.net template ids, see docs/shop/EMAILS.md)
SENDER_TPL_DELAY=...
SENDER_TPL_ALERT=...
SENDER_TPL_FEEDBACK=...
SENDER_TPL_CLAIM=...         ("fill in your details" after a Payhip payment with no form, docs/shop/EMAILS.md 5)
SENDER_WAITLIST_GROUP=...    (Sender.net group id of "no-time waitlist")
SENDER_POLAR_GROUP=...       (Sender.net group id of "far-north waitlist")
FEEDBACK_FORM_URL=...        (optional: leave out to send no feedback emails)
```

Optional lines (defaults shown): `SHOP_BASE_URL=https://cosmicuniversum.com`, `MODEL_WRITER=claude-sonnet-5-5`,
`MODEL_CHECKER=claude-sonnet-5-5`, `DEBUG_DIR` (empty: no debug files). A `MODEL_HUMANIZER` line is ignored: there is no humanizer step since 2026-10-29.

The worker user must read the file:

```bash
sudo chown root:cosmic /etc/cosmic-report/env
sudo chmod 640 /etc/cosmic-report/env
```

## 4. Test by hand

```bash
cd /opt/cosmic/repo
sudo -u cosmic bash -c 'set -a; . /etc/cosmic-report/env; set +a; /opt/cosmic/venv/bin/python -m pytest tools/shop -q'
sudo -u cosmic bash -c 'set -a; . /etc/cosmic-report/env; set +a; /opt/cosmic/venv/bin/python tools/shop/worker.py once'
```

The tests must say `passed`. `once` prints nothing when the queue is empty.

## 5. Turn on the timers

```bash
sudo cp /opt/cosmic/repo/tools/shop/systemd/* /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now cosmic-report.timer cosmic-report-daily.timer
systemctl list-timers 'cosmic-report*'
```

## 6. Look at what it does

```bash
journalctl -u cosmic-report -n 50          # the last 50 log lines
journalctl -u cosmic-report -f             # follow live (Ctrl+C to stop)
journalctl -u cosmic-report-daily -n 20
```

Each line shows the order id, the step, ok or fail, seconds, tokens and the cost in USD.

## 7. Owner commands

```bash
cd /opt/cosmic/repo
sudo -u cosmic bash -c 'set -a; . /etc/cosmic-report/env; set +a; /opt/cosmic/venv/bin/python tools/shop/worker.py retry <order id>'
sudo -u cosmic bash -c 'set -a; . /etc/cosmic-report/env; set +a; /opt/cosmic/venv/bin/python tools/shop/worker.py resend <customer email>'
```

- `retry`: a FAILED order goes back to the queue. The worker takes it within a minute.
- `resend`: sends the same download link again (orders delivered in the last 30 days).

## 7b. Alerts and what to do

Every alert email starts with what happened. If Sender.net cannot send an alert, the worker keeps it and tries again every minute.

| Alert says | What it means | What you do |
|---|---|---|
| Order `<id>` needs a look: `<step>: ...` | The report failed. The customer got the "being finished by hand" email. | Read `journalctl -u cosmic-report -n 100`. Fix the cause. Run `retry <id>`. If it still fails, make the report by hand within 24 hours. |
| Order `<id>` needs a look: lease expired 3 times | The worker stopped in the middle 3 times (crash or time limit). The customer got the "being finished by hand" email. | Same as above. Look for `step=... status=fail` lines for this order. |
| A Payhip webhook came with a wrong signature | The webhook URL key was right but the signature was not: `PAYHIP_API_KEY` is wrong, or someone knows the URL. Nothing changed. | Check the secret against Payhip Settings → Developer. If it is right, make a new `PING_SECRET` and change the webhook URL in Payhip. |
| Payhip payment `<id>` is for another product | `PAYHIP_PRODUCT_ID` in `wrangler.toml` is wrong, or another Payhip product was sold. | If it was this product: fix the id, deploy, then ask Payhip to resend the webhook (or handle the order by hand). |
| Payhip payment `<id>` has an unexpected price / no usable email | Held in `orders/held/payhip-<id>.json` in R2. Nothing was paid. | A new price or discount: add it to `PAYHIP_ALLOWED_CENTS`. Then make the order by hand, or refund. |
| Payhip payment `<id>` has no order form yet | The customer paid with an email that has no order form. They got the "fill in your details" email with a one-time link. | Usually nothing. |
| Payhip payment `<id>`: the customer filled in the form, order `<id>` is paid | The claim link was used. | Nothing. |
| Payhip payment `<id>` was never followed by an order form | The claim link expired after 14 days. | Email the buyer (see the Payhip sale), or refund in Payhip. |
| Payhip payment `<id>` paid order `<id>`, the newest of N unpaid orders | The customer filled in the form more than once. | Usually nothing. The other copies are deleted after 24 hours. |
| Payhip payment `<id>` was refunded | Payhip reports a refund. Nothing was deleted. | Check it in Payhip. |
| Order `<id>`: the Payhip email differs from the form email | Only after a claim link; the reading goes to the form email. | Usually nothing. If the customer writes, use `resend`. |
| N new far-north sign-up(s) ... | People whose birth town is past 66° left their email. They could not order. | Open the "far-north waitlist" group in Sender.net. The "town" field shows each town. Contact them when you are ready. |
| A broken order file (...) was moved to orders/broken/ | A file in the queue was not valid JSON. The queue goes on. | Look at the file in R2. Delete it if it is junk. |

## 8. Update the code

```bash
sudo -u cosmic git -C /opt/cosmic/repo pull
sudo -u cosmic /opt/cosmic/venv/bin/pip install -r /opt/cosmic/repo/tools/shop/requirements.txt
sudo cp /opt/cosmic/repo/tools/shop/systemd/* /etc/systemd/system/ && sudo systemctl daemon-reload
```
