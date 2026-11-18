import { addAlert, getJson, json, nowMs, outFetch, putOrder, randomId, verifyTurnstile } from "../../_shared/shop.js";
import { checkOrder } from "../../_shared/order-check.js";
import { emailPrefix, settle } from "../../_shared/sale.js";
import { findPlace } from "../../../public/report/js/places.js";

// The order form posts here. Checks everything again and saves a PENDING order in R2, indexed by
// email, then returns the Payhip product link: the Payhip webhook finds the order by the email
// the customer pays with. Unpaid orders are deleted after 24 hours (cleanup).
// With `claim` (the one-time link sent after a payment that had no form yet), the order is
// created as PAID straight away.
export async function onRequestPost({ request, env }) {
  if (!env.PAYHIP_PRODUCT_URL || !env.PAYHIP_PRODUCT_ID) {
    return json({ field: "", error: "Orders are not open yet. Please try again later." }, 503);
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ field: "", error: "Something went wrong. Please reload the page and try again." }, 400);
  }
  const ip = request.headers.get("cf-connecting-ip");
  if (!(await verifyTurnstile(body?.turnstile, env.TURNSTILE_SECRET, ip, outFetch(env)))) {
    return json({ field: "turnstile", error: "The robot check failed. Please try again." }, 403);
  }
  const now = nowMs(env);
  const bucket = env.FILES;

  let claim = null;
  if (body?.claim !== undefined && body?.claim !== null && body?.claim !== "") {
    const token = String(body.claim);
    claim = /^[a-z0-9]{32}$/.test(token) ? await getJson(bucket, `claims/${token}.json`) : null;
    if (!claim || Date.parse(claim.expiresAt) < now) {
      return json({ field: "", error: "This link has expired or was already used. Please write to hello@cosmicuniversum.com." }, 410);
    }
  }

  const assets = (u) => env.ASSETS.fetch(new URL(u, request.url));
  const r = await checkOrder(body, { findPlace: (p) => findPlace(p, { fetch: assets }), now });
  if (!r.ok) return json({ field: r.field, error: r.error }, 400);

  const order = { id: randomId(), status: "pending", createdAt: new Date(now).toISOString(), ...r.order };
  await putOrder(bucket, order);

  if (claim) {
    await bucket.delete(`claims/${claim.token}.json`);
    await settle(env, order, { key: claim.saleKey, id: claim.saleId, email: claim.email, price: claim.price, currency: claim.currency }, now);
    await addAlert(bucket, `Payhip payment ${claim.saleId}: the customer filled in the form, order ${order.id} is paid.`, now);
    return json({ paid: true });
  }

  await bucket.put(`${await emailPrefix(order.email)}${order.id}`, "", { customMetadata: { at: order.createdAt } });
  return json({ pay: env.PAYHIP_PRODUCT_URL });
}
