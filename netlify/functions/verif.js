import { json, supabasePublic, supabaseAdmin, clientIp, ipHash, todayJakarta } from "./_shared.js";

function tokenFromLink(value) {
  let u;
  try { u = new URL(value); } catch { return null; }
  const hash = new URLSearchParams((u.hash || "").replace(/^#/, ""));
  const accessToken = hash.get("access_token") || u.searchParams.get("access_token");
  const tokenHash = u.searchParams.get("token_hash") || u.searchParams.get("token");
  const type = u.searchParams.get("type") || "magiclink";
  return { accessToken, tokenHash, type };
}

export async function handler(event) {
  if (event.httpMethod === "OPTIONS") return json(200, {});
  if (event.httpMethod !== "POST") return json(405, { error: "METHOD_NOT_ALLOWED" });
  try {
    const body = JSON.parse(event.body || "{}");
    const email = String(body.email || "").trim().toLowerCase();
    const magicLink = String(body.magicLink || "").trim();
    const parsed = tokenFromLink(magicLink);
    if (!/^\S+@\S+\.\S+$/.test(email) || !parsed || (!parsed.accessToken && !parsed.tokenHash))
      return json(400, { error: "INVALID_LINK", message: "Link verifikasi tidak valid. Salin link lengkap dari email." });

    const auth = supabasePublic();
    let user = null;
    if (parsed.accessToken) {
      const { data, error } = await auth.auth.getUser(parsed.accessToken);
      if (error) return json(400, { error: "INVALID_LINK", message: "Link kedaluwarsa atau tidak valid." });
      user = data.user;
    } else {
      const allowed = ["magiclink", "email", "signup"];
      const verifyType = allowed.includes(parsed.type) ? parsed.type : "magiclink";
      const { data, error } = await auth.auth.verifyOtp({ token_hash: parsed.tokenHash, type: verifyType });
      if (error) return json(400, { error: "INVALID_LINK", message: error.message });
      user = data.user;
    }
    if (!user?.email || user.email.toLowerCase() !== email)
      return json(403, { error: "EMAIL_MISMATCH", message: "Email pada link tidak cocok dengan email yang dimasukkan." });

    const db = supabaseAdmin();
    const day = todayJakarta();
    const hash = ipHash(clientIp(event));
    const { data, error } = await db.rpc("ryntaxam_claim_daily_usage", {
      p_email: email, p_ip_hash: hash, p_usage_date: day
    });
    if (error) throw new Error(error.message);
    if (data === "LOCKED") return json(423, { error: "LOCKED", message: "Website sedang dikunci admin." });
    if (data === "USED") return json(429, { error: "USED", message: "Kuota kamu hari ini sudah digunakan." });
    if (data === "QUOTA_EXCEEDED") return json(429, { error: "QUOTA_EXCEEDED", message: "Kuota harian website sudah habis." });
    return json(200, { message: `VIP aktif untuk ${email}.` });
  } catch (e) {
    return json(500, { error: "SERVER_ERROR", message: e.message });
  }
}
