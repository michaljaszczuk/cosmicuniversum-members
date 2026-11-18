# Report shop: owner checklist

Do these steps before the first real order. The code is ready; these steps need your accounts.
Never paste a key or token into chat or git.

## 1. Payhip (replaces Gumroad, owner decision 2026-11-18)

- [ ] Create one digital product: "Six-System Birth Reading", price $8.99 ("launch price"; never show a crossed-out $14.99 that was never charged: EU price rules). The copy says entertainment and self-reflection, never prediction. No file is needed: the reading is emailed by our worker. In the product's delivery message write: "Your reading is being made from the details you entered on cosmicuniversum.com. It reaches your email within minutes, always within 24 hours."
- [ ] Copy the product link (`https://payhip.com/b/XXXXX`) into `wrangler.toml` as `PAYHIP_PRODUCT_URL`, and the code at its end (`XXXXX`) as `PAYHIP_PRODUCT_ID`.
- [ ] When the price goes to $14.99, it is already allowed in `PAYHIP_ALLOWED_CENTS`. Any other price (a discount code) must be added there, or the payment is held and you get an alert.
- [ ] Settings → Developer: copy the API key into the Cloudflare secret `PAYHIP_API_KEY` (step 4).
- [ ] Settings → Developer → Webhooks: add `https://cosmicuniversum.com/api/report/payhip?key=<PING_SECRET>` (same PING_SECRET as before).
- [ ] Beta coupon: 100% off, limited uses. A $0 payment counts as a beta order.
- [ ] Customers must pay on Payhip with the same email as on the order form; the form says so. If they don't, they get a "fill in your details" email with a one-time link (template 5), and you get an alert.

## 2. Anthropic

- [ ] Find or make an API key at console.anthropic.com. Put it only in `/etc/cosmic-report/env` on the VPS (docs/SHOP-VPS-SETUP.md, step 3).

## 3. Sender.net

- [x] Check that your plan includes transactional email. (Pro plan, upgraded 2026-10-29.)
- [x] Verify the sending domain.
- [ ] Make template 5 ("fill in your details", `SENDER_TPL_CLAIM`) from `docs/shop/EMAILS.md` and put its id in the VPS env file.
- [x] Approve the 4 email texts in `docs/shop/EMAILS.md`, make them as transactional templates, and put the template ids in the VPS env file. (Made 2026-10-29 as Custom HTML, tracking off. Ids: `SENDER_TPL_READY=dNEgNz`, `SENDER_TPL_DELAY=aOEjON`, `SENDER_TPL_ALERT=dPMkPn`, `SENDER_TPL_FEEDBACK=dRMmRR`. Delete the old plain-text draft "Report ready", the oldest one in the list. Not test-sent yet.)
- [x] Make a subscriber group "no-time waitlist" and put its id in the env file (`SENDER_WAITLIST_GROUP`). (Made 2026-10-29. Id from the group URL: `axB2xn`.)
- [x] Make a subscriber group "far-north waitlist" and put its id in the env file (`SENDER_POLAR_GROUP`). People whose birth town is past 66° land here. (Made 2026-10-29. Id from the group URL: `dyD9yw`.)
- [x] Make a custom subscriber field "town" (text). Check that its tag is `{$town}`; the worker fills it. (Made. The Sender screen shows the tag as `{{town}}`; check the API key at the test purchase.)
- [ ] Make an API token (Settings → API access tokens) for the env file (`SENDER_API_TOKEN`).

## 4. Cloudflare secrets

Make 2 long random values first (for example with `openssl rand -hex 32`): one for `PING_SECRET`, one for `WORKER_SECRET`.
Run each line in Claude Code with the `!` prefix. Each asks for the value; paste it there, not in chat.

```
! npx wrangler pages secret put PING_SECRET --project-name cosmicuniversum
! npx wrangler pages secret put WORKER_SECRET --project-name cosmicuniversum
! npx wrangler pages secret put PAYHIP_API_KEY --project-name cosmicuniversum
! npx wrangler pages secret put SELLER_NAME --project-name cosmicuniversum
! npx wrangler pages secret put SELLER_ADDRESS --project-name cosmicuniversum
! npx wrangler pages secret put SELLER_EMAIL --project-name cosmicuniversum
! npx wrangler pages secret put TURNSTILE_SECRET --project-name cosmicuniversum
```

`TURNSTILE_SECRET` is the secret key of the Turnstile widget whose site key is in `wrangler.toml`.
`SELLER_*` fill the /contact page (kept out of the public repo). `SELLER_ADDRESS` uses `|` between lines: street|postcode town|country.
Use the same `WORKER_SECRET` value in the VPS env file.

## 5. Texts to approve (approved 2026-10-28)

- [x] Order form copy: `public/report/index.html` and the messages in `public/report/js/order-form.js` and `functions/_shared/order-check.js`.
- [x] Privacy note: `public/report/privacy/index.html` (contact: hello@cosmicuniversum.com).
- [x] Terms: `public/report/terms/index.html` (contact: hello@cosmicuniversum.com).
- [x] The 4 emails: `docs/shop/EMAILS.md`.

## 6. Decide

- [x] The price: $8.99 launch price, later $14.99 (owner decision 2026-11-18; was $9.99 for the old report).
- [ ] The feedback form tool (for the beta email). Put its link in `FEEDBACK_FORM_URL`.

## 7. First test with Payhip (no money: use the 100% beta coupon)

1. Deploy the site. Set up the VPS (docs/SHOP-VPS-SETUP.md).
2. Open `https://cosmicuniversum.com/report/`, fill in the form with your own data and your own email, and pay on Payhip with the same email and the 100% coupon.
2b. Test the claim path too: buy once more with the coupon WITHOUT filling in the form first. You should get the "fill in your details" email; its link opens the form and the reading follows.
3. Within a few minutes: the report email arrives. Check the PDF and the download link.
4. On the VPS: `journalctl -u cosmic-report -n 50` shows every step `ok` and the cost.
5. If something fails, you get an alert email. Then run `worker.py retry <order id>` after the fix.

## 8. Beta

- [ ] Send the 100% code to 5 subscribers first. Read their feedback. Fix. Then send it to the other 45.
