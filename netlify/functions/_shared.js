import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";

export function json(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": process.env.SITE_URL || "*",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
    },
    body: JSON.stringify(body)
  };
}

export function supabaseAdmin() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Konfigurasi Supabase belum lengkap.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export function supabasePublic() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Konfigurasi Supabase belum lengkap.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export function clientIp(event) {
  const h = event.headers || {};
  return h["x-nf-client-connection-ip"] ||
    (h["x-forwarded-for"] || "unknown").split(",")[0].trim() ||
    "unknown";
}

export function ipHash(ip) {
  const secret = process.env.HASH_SECRET;
  if (!secret) throw new Error("HASH_SECRET belum diatur.");
  return createHash("sha256").update(`${secret}:${ip}`).digest("hex");
}

export function todayJakarta() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date());
}

export function methodAllowed(event, method) {
  return event.httpMethod === method || event.httpMethod === "OPTIONS";
}

export function siteUrl() {
  const value = process.env.SITE_URL;
  if (!value) throw new Error("SITE_URL belum diatur.");
  return value.replace(/\/$/, "");
}
