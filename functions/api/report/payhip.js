import { addAlert, findOrder, getJson, json, listAll, nowMs, safeEqual } from "../../_shared/shop.js";
import { allowedCents, emailPrefix, openClaim, ourItem, settle, signatureOk } from "../../_shared/sale.js";

// POST /api/report/payhip?key=<PING_SECRET>: Payhip webhook (Settings > Developer > Webhooks).
// Order of checks: our URL key, Payhip's signature, event type, product, price, already seen.
// Then the newest PENDING order with the same email becomes PAID. With no such order the payment
// becomes a claim: the customer gets a one-time link to the form (sent by the worker).
// Alert texts never hold birth data or an email address.
export async function onRequestPost({ request, env }) {
  const key = new URL(request.url).searchParams.get("key") || "";
  if (!env.PING_SECRET || !safeEqual(key, env.PING_SECRET)) return json({ error: "forbidden" }, 403);
  let p;
  try {
    p = await request.json();
  } catch {
    return json({ error: "bad json" }, 400);
  }
  const now = nowMs(env);
  const bucket = env.FILES;
  if (!(await signatureOk(p, env.PAYHIP_API_KEY))) {
    await addAlert(bucket, "A Payhip webhook came with a wrong signature. Check PAYHIP_API_KEY (or someone knows the webhook URL).", now);
    return json({ error: "forbidden" }, 403);
  }
  const id = String(p.id ?? "");
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return json({ error: "no transaction id" }, 400);
  const saleKey = `sales/payhip-${id}.json`;

  if (p.type === "refunded") {
    const seen = await getJson(bucket, saleKey);
    await addAlert(bucket, `Payhip payment ${id} was refunded (${seen?.id ? `order ${seen.id}` : seen?.claim ? "claim, no order yet" : "no order known"}). Nothing was deleted.`, now);
    return json({ ok: true });
  }
  if (p.type !== "paid") return json({ ok: true }); // subscription events: not used

  if (await getJson(bucket, saleKey)) return json({ ok: true }); // Payhip sent it again
  const price = /^\d{1,7}$/.test(String(p.price ?? "").trim()) ? Number(String(p.price).trim()) : Number.NaN;
  const sale = { key: saleKey, id, email: String(p.email || "").trim(), price, currency: String(p.currency || "") };

  if (!ourItem(p, env.PAYHIP_PRODUCT_ID)) {
    await addAlert(bucket, `Payhip payment ${id} is for another product (or PAYHIP_PRODUCT_ID is wrong). Nothing was done.`, now);
    return json({ ok: true });
  }
  const allowed = allowedCents(env);
  if (!Number.isFinite(price) || (allowed && !allowed.includes(price))) {
    await bucket.put(`orders/held/payhip-${id}.json`, JSON.stringify({ ...sale, at: new Date(now).toISOString() }));
    await addAlert(bucket, `Payhip payment ${id} has an unexpected price (${p.price} ${sale.currency}). It is held in orders/held/; `
      + "check PAYHIP_ALLOWED_CENTS.", now);
    return json({ ok: true });
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(sale.email)) {
    await bucket.put(`orders/held/payhip-${id}.json`, JSON.stringify({ ...sale, at: new Date(now).toISOString() }));
    await addAlert(bucket, `Payhip payment ${id} has no usable email. It is held in orders/held/.`, now);
    return json({ ok: true });
  }

  // Newest pending order with this email.
  const prefix = await emailPrefix(sale.email);
  const pending = [];
  for (const obj of await listAll(bucket, prefix)) {
    const found = await findOrder(bucket, obj.key.slice(prefix.length));
    if (found?.status === "pending") pending.push(found.order);
  }
  pending.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  if (pending.length) {
    await settle(env, pending[0], sale, now);
    if (pending.length > 1) {
      await addAlert(bucket, `Payhip payment ${id} paid order ${pending[0].id}, the newest of ${pending.length} unpaid orders with the same email. `
        + "The others stay unpaid and are deleted after 24 hours.", now);
    }
    return json({ ok: true });
  }
  await openClaim(env, sale, now);
  await addAlert(bucket, `Payhip payment ${id} has no order form yet. The customer gets an email with a link to fill it in.`, now);
  return json({ ok: true });
}
