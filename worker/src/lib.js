// Pure helpers for the review worker. No Worker-only globals beyond the
// standard Web APIs, so everything here can be tested with `node --test`.

export const TURNSTILE_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
export const MAX_BODY_BYTES = 8 * 1024;
export const LINK_ERROR = "Please remove links from your review.";
export const SPAM_ERROR = "Spam check failed. Please try again.";
export const SAVE_ERROR =
  "Sorry, we couldn't save your review right now. Please try again later or send it on WhatsApp.";

// ASCII control characters are stripped. In multi-line text only the newline
// (\n) survives; single-line fields lose newlines as well.
const CONTROL_KEEP_NEWLINES = /[\u0000-\u0009\u000B-\u001F\u007F]/g;
const CONTROL_ALL = /[\u0000-\u001F\u007F]/g;
const LINK_PATTERN = /https?:\/\/|www\./i;

function cleanLine(value) {
  return value.replace(CONTROL_ALL, "").trim();
}

function cleanMultiline(value) {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(CONTROL_KEEP_NEWLINES, "")
    .trim()
    .replace(/\n{3,}/g, "\n\n");
}

export function validateReview(body) {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Something went wrong with your submission. Please try again." };
  }

  const str = (v) => (typeof v === "string" ? v : "");
  const name = cleanLine(str(body.name));
  const country = cleanLine(str(body.country));
  const text = cleanMultiline(str(body.text));

  if (!name) return { ok: false, error: "Please enter your name." };
  if (name.length < 2) return { ok: false, error: "Your name is a little too short." };
  if (name.length > 60) return { ok: false, error: "Your name is too long (60 characters at most)." };

  if (country.length > 40) {
    return { ok: false, error: "Your country is too long (40 characters at most)." };
  }

  let rating = body.rating;
  if (typeof rating === "string" && /^\s*\d+\s*$/.test(rating)) rating = Number(rating);
  if (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false, error: "Please choose a rating from 1 to 5 stars." };
  }

  if (!text) return { ok: false, error: "Please write a few words about your trip." };
  if (text.length < 10) {
    return { ok: false, error: "Your review is a little too short. Please write at least 10 characters." };
  }
  if (text.length > 1500) {
    return { ok: false, error: "Your review is too long (1500 characters at most)." };
  }

  if (body.consent !== true) {
    return { ok: false, error: "Please tick the box to let us publish your review." };
  }

  if ([name, country, text].some((s) => LINK_PATTERN.test(s))) {
    return { ok: false, error: LINK_ERROR };
  }

  return { ok: true, value: { name, country, rating, text } };
}

export function slugify(name) {
  const slug = String(name ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\x00-\x7F]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30)
    .replace(/-+$/g, "");
  return slug || "guest";
}

export function colomboDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function randomId(length = 6) {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return out;
}

export function makeFilename(date, name, rand = randomId()) {
  return `${date}-${slugify(name)}-${rand}.json`;
}

export function buildReviewObject(value, date) {
  return {
    name: value.name,
    country: value.country,
    rating: value.rating,
    date,
    text: value.text,
    photo: "",
    video: "",
    source: "website",
    published: false,
  };
}

export function serializeReview(obj) {
  return JSON.stringify(obj, null, 2) + "\n";
}

export function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  const chunk = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export async function verifyTurnstile(token, secret, ip, fetchImpl = fetch) {
  if (!token || typeof token !== "string" || !secret) return false;
  try {
    const form = new FormData();
    form.append("secret", secret);
    form.append("response", token);
    if (ip) form.append("remoteip", ip);
    const res = await fetchImpl(TURNSTILE_URL, { method: "POST", body: form });
    const json = await res.json();
    return json?.success === true;
  } catch (err) {
    console.error("Turnstile verification error:", err?.message ?? err);
    return false;
  }
}

export function parseAllowedOrigins(value) {
  return String(value ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function corsHeaders(origin, allowedOrigins) {
  if (!origin || !allowedOrigins.includes(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    Vary: "Origin",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
  };
}
