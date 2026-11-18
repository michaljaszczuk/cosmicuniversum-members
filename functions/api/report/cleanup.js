import { KEEP, PENDING_TTL, addAlert, getJson, json, listAll, nowMs, requireWorker } from "../../_shared/shop.js";

// Daily. Unpaid orders and their email-index entries go after 24 hours. Delivered records, PDFs and
// tokens go 30 days after delivery. A paid claim whose form was never filled in is reported to the
// owner once when its link expires (the owner decides on a refund); the payment record stays.
export async function onRequestPost({ request, env }) {
  const denied = requireWorker(request, env);
  if (denied) return denied;
  const bucket = env.FILES;
  const now = nowMs(env);
  const counts = { pending: 0, emails: 0, claims: 0, delivered: 0, tokens: 0 };
  const old = (obj, ttl) => now - Date.parse(obj.customMetadata?.at) > ttl;

  for (const obj of await listAll(bucket, "orders/pending/")) {
    if (!old(obj, PENDING_TTL)) continue;
    await bucket.delete(obj.key);
    counts.pending++;
  }
  for (const obj of await listAll(bucket, "emails/")) {
    if (!old(obj, PENDING_TTL + 3600000)) continue;
    await bucket.delete(obj.key);
    counts.emails++;
  }
  for (const obj of await listAll(bucket, "claims/")) {
    const c = await getJson(bucket, obj.key);
    if (!c || Date.parse(c.expiresAt) >= now) continue;
    await addAlert(bucket, `Payhip payment ${c.saleId} was never followed by an order form; its link has expired. `
      + "Consider a refund in Payhip.", now);
    await bucket.delete(obj.key);
    counts.claims++;
  }
  for (const obj of await listAll(bucket, "orders/delivered/")) {
    if (!old(obj, KEEP)) continue;
    const o = await getJson(bucket, obj.key);
    if (!o) continue;
    const saleKey = o.sale_id ? (o.paidVia === "payhip" ? `sales/payhip-${o.sale_id}.json` : `sales/${o.sale_id}.json`) : null;
    await bucket.delete([obj.key, `reports/${o.id}.pdf`, ...(saleKey ? [saleKey] : [])]);
    counts.delivered++;
    if (o.token) {
      await bucket.delete(`tokens/${o.token}.json`);
      counts.tokens++;
    }
  }
  for (const obj of await listAll(bucket, "tokens/")) {
    const t = await getJson(bucket, obj.key);
    if (t && Date.parse(t.expiresAt) < now) {
      await bucket.delete(obj.key);
      counts.tokens++;
    }
  }
  return json(counts);
}
