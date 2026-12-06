import {
  MAX_BODY_BYTES,
  SAVE_ERROR,
  SPAM_ERROR,
  buildReviewObject,
  colomboDate,
  corsHeaders,
  makeFilename,
  parseAllowedOrigins,
  serializeReview,
  toBase64Utf8,
  validateReview,
  verifyTurnstile,
} from "./lib.js";

function json(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...cors },
  });
}

const fail = (error, status, cors) => json({ ok: false, error }, status, cors);

async function readBody(request) {
  const declared = Number(request.headers.get("Content-Length"));
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return { tooLarge: true };
  const buf = await request.arrayBuffer();
  if (buf.byteLength > MAX_BODY_BYTES) return { tooLarge: true };
  return { text: new TextDecoder().decode(buf) };
}

async function saveToGitHub(env, path, review, fetchImpl) {
  const content = toBase64Utf8(serializeReview(review));
  const message = `New website review from ${review.name.slice(0, 40)} (hidden until approved) [skip ci]`;
  const url = `https://api.github.com/repos/${env.GITHUB_REPO}/contents/${path}`;
  const res = await fetchImpl(url, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "skylanka-reviews-worker",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message,
      content,
      branch: env.GITHUB_BRANCH,
      committer: {
        name: "Website review form",
        email: "reviews-bot@users.noreply.github.com",
      },
    }),
  });
  if (res.status === 201) return true;
  let detail = "";
  try {
    detail = await res.text();
  } catch {
    // ignore
  }
  console.error(`GitHub save failed: status ${res.status}`, detail);
  return false;
}

export async function handleRequest(request, env, fetchImpl = fetch) {
  const allowed = parseAllowedOrigins(env.ALLOWED_ORIGINS);
  const origin = request.headers.get("Origin");
  const cors = corsHeaders(origin, allowed);

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }

  const url = new URL(request.url);
  if (request.method !== "POST" || url.pathname !== "/api/review") {
    return fail("Not found", 404, cors);
  }

  if (!origin || !allowed.includes(origin)) {
    return fail("Origin not allowed", 403, cors);
  }

  const body = await readBody(request);
  if (body.tooLarge) {
    return fail("Your review is too large to send. Please shorten it and try again.", 413, cors);
  }

  let data;
  try {
    data = JSON.parse(body.text);
  } catch {
    return fail("We couldn't read your submission. Please try again.", 400, cors);
  }
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    return fail("We couldn't read your submission. Please try again.", 400, cors);
  }

  // Honeypot: pretend success, save nothing.
  if (typeof data.website === "string" && data.website.trim() !== "") {
    return json({ ok: true }, 200, cors);
  }

  const result = validateReview(data);
  if (!result.ok) return fail(result.error, 400, cors);

  const ip = request.headers.get("CF-Connecting-IP");
  const human = await verifyTurnstile(data.turnstileToken, env.TURNSTILE_SECRET, ip, fetchImpl);
  if (!human) return fail(SPAM_ERROR, 403, cors);

  const date = colomboDate();
  const review = buildReviewObject(result.value, date);
  const filename = makeFilename(date, review.name);
  const path = `${env.REVIEWS_PATH}/${filename}`;

  if (env.DRY_RUN === "true") {
    return json({ ok: true, dryRun: true, path, review }, 200, cors);
  }

  if (!env.GITHUB_TOKEN) {
    console.error("GITHUB_TOKEN is not configured");
    return fail(SAVE_ERROR, 500, cors);
  }

  try {
    const saved = await saveToGitHub(env, path, review, fetchImpl);
    if (!saved) return fail(SAVE_ERROR, 502, cors);
  } catch (err) {
    console.error("GitHub request error:", err?.message ?? err);
    return fail(SAVE_ERROR, 502, cors);
  }
  return json({ ok: true }, 200, cors);
}

export default {
  async fetch(request, env, ctx) {
    try {
      return await handleRequest(request, env);
    } catch (err) {
      console.error("Unhandled error:", err?.message ?? err);
      return fail(SAVE_ERROR, 500, corsHeaders(request.headers.get("Origin"), parseAllowedOrigins(env.ALLOWED_ORIGINS)));
    }
  },
};
