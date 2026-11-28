import { json, supabaseAdmin, clientIp, ipHash, todayJakarta } from "./_shared.js";

export async function handler(event) {
  if (event.httpMethod === "OPTIONS") return json(200, {});
  if (event.httpMethod !== "GET") return json(405, { error: "METHOD_NOT_ALLOWED" });
  try {
    const db = supabaseAdmin();
    const day = todayJakarta();
    const hash = ipHash(clientIp(event));
    const [{ data: settings, error: se }, { data: own, error: oe }, { count, error: ce }] =
      await Promise.all([
        db.from("app_settings").select("locked,daily_quota").eq("id", 1).single(),
        db.from("daily_usage").select("id").eq("usage_date", day).eq("ip_hash", hash).maybeSingle(),
        db.from("daily_usage").select("id", { count: "exact", head: true }).eq("usage_date", day)
      ]);
    if (se || oe || ce) throw new Error("Gagal membaca status layanan.");
    const now = new Date();
    const jakarta = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
    const reset = new Date(jakarta);
    reset.setHours(24, 0, 0, 0);
    const resetIn = Math.max(1, Math.floor((reset - jakarta) / 1000));
    const locked = !!settings.locked;
    const quotaOut = Number(count || 0) >= Number(settings.daily_quota);
    return json(200, { locked, quotaOut, used: !!own, resetIn });
  } catch (e) {
    return json(500, { error: "SERVER_ERROR", message: e.message });
  }
}
