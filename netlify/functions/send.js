import { json, supabasePublic, supabaseAdmin, clientIp, ipHash, todayJakarta, siteUrl } from "./_shared.js";

export async function handler(event) {
  if (event.httpMethod === "OPTIONS") return json(200, {});
  if (event.httpMethod !== "POST") return json(405, { error: "METHOD_NOT_ALLOWED" });
  try {
    const body = JSON.parse(event.body || "{}");
    const email = String(body.email || "").trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254)
      return json(400, { error: "INVALID_EMAIL", message: "Alamat email tidak valid." });

    const db = supabaseAdmin();
    const day = todayJakarta();
    const hash = ipHash(clientIp(event));
    const [{ data: settings, error: se }, { data: own, error: oe }, { count, error: ce }] =
      await Promise.all([
        db.from("app_settings").select("locked,daily_quota").eq("id", 1).single(),
        db.from("daily_usage").select("id").eq("usage_date", day).eq("ip_hash", hash).maybeSingle(),
        db.from("daily_usage").select("id", { count: "exact", head: true }).eq("usage_date", day)
      ]);
    if (se || oe || ce) throw new Error("Gagal memeriksa kuota.");
    if (settings.locked) return json(423, { error: "LOCKED", message: "Website sedang dikunci admin." });
    if (own) return json(429, { error: "USED", message: "Kuota alamat jaringan ini sudah digunakan hari ini." });
    if (Number(count || 0) >= Number(settings.daily_quota))
      return json(429, { error: "QUOTA_EXCEEDED", message: "Kuota harian website sudah habis." });

    const auth = supabasePublic();
    const { error } = await auth.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${siteUrl()}/`,
        shouldCreateUser: true
      }
    });
    if (error) return json(400, { error: "EMAIL_SEND_FAILED", message: error.message });
    return json(200, { message: "Link verifikasi berhasil dikirim. Periksa inbox atau spam." });
  } catch (e) {
    return json(500, { error: "SERVER_ERROR", message: e.message });
  }
}
