import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import worker, { handleRequest } from "../src/index.js";

const ORIGIN = "https://f3rnandez57.github.io";
const baseEnv = () => ({
  GITHUB_REPO: "F3rNaNDEZ57/skylankatours",
  GITHUB_BRANCH: "main",
  REVIEWS_PATH: "content/reviews",
  ALLOWED_ORIGINS: "https://f3rnandez57.github.io,http://localhost:8080",
  DRY_RUN: "false",
  GITHUB_TOKEN: "ghp_secret_token_value",
  TURNSTILE_SECRET: "tsecret",
});

const goodBody = () => ({
  name: "José Müller",
  country: "Germany",
  rating: 5,
  text: "Wonderful trip! Sigiriya at sunrise was unforgettable.\n\nThank you.",
  consent: true,
  website: "",
  turnstileToken: "tok",
});

function post(body, { origin = ORIGIN, raw, headers = {} } = {}) {
  const h = { "Content-Type": "application/json", "CF-Connecting-IP": "9.9.9.9", ...headers };
  if (origin) h.Origin = origin;
  return new Request("https://worker.example/api/review", {
    method: "POST",
    headers: h,
    body: raw ?? JSON.stringify(body),
  });
}

// Mock fetch: records calls; turnstile and github answers configurable.
function mockFetch({ turnstile = true, githubStatus = 201, githubText = "" } = {}) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).includes("challenges.cloudflare.com")) {
      return new Response(JSON.stringify({ success: turnstile }), { status: 200 });
    }
    if (String(url).startsWith("https://api.github.com/")) {
      return new Response(githubText, { status: githubStatus });
    }
    throw new Error("unexpected fetch " + url);
  };
  fn.calls = calls;
  return fn;
}

const realError = console.error;
afterEach(() => {
  console.error = realError;
});

test("OPTIONS from allowed origin gives 204 with CORS headers", async () => {
  const f = mockFetch();
  const res = await handleRequest(
    new Request("https://worker.example/api/review", { method: "OPTIONS", headers: { Origin: ORIGIN } }),
    baseEnv(),
    f,
  );
  assert.equal(res.status, 204);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), ORIGIN);
  assert.equal(res.headers.get("Vary"), "Origin");
  assert.equal(res.headers.get("Access-Control-Allow-Methods"), "POST, OPTIONS");
  assert.equal(res.headers.get("Access-Control-Allow-Headers"), "Content-Type");
  assert.equal(res.headers.get("Access-Control-Max-Age"), "86400");
  assert.equal(f.calls.length, 0);
});

test("OPTIONS on any path is a preflight", async () => {
  const res = await handleRequest(
    new Request("https://worker.example/whatever", { method: "OPTIONS", headers: { Origin: "http://localhost:8080" } }),
    baseEnv(),
    mockFetch(),
  );
  assert.equal(res.status, 204);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), "http://localhost:8080");
});

test("OPTIONS from a disallowed origin has no CORS allow-origin", async () => {
  const res = await handleRequest(
    new Request("https://worker.example/api/review", { method: "OPTIONS", headers: { Origin: "https://evil.example" } }),
    baseEnv(),
    mockFetch(),
  );
  assert.equal(res.status, 204);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), null);
});

test("POST from a disallowed origin gives 403", async () => {
  const f = mockFetch();
  const res = await handleRequest(post(goodBody(), { origin: "https://evil.example" }), baseEnv(), f);
  assert.equal(res.status, 403);
  assert.deepEqual(await res.json(), { ok: false, error: "Origin not allowed" });
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), null);
  assert.equal(f.calls.length, 0);
});

test("POST with no Origin gives 403", async () => {
  const res = await handleRequest(post(goodBody(), { origin: null }), baseEnv(), mockFetch());
  assert.equal(res.status, 403);
});

test("other method or path gives 404", async () => {
  for (const req of [
    new Request("https://worker.example/api/review", { method: "GET", headers: { Origin: ORIGIN } }),
    new Request("https://worker.example/other", { method: "POST", headers: { Origin: ORIGIN }, body: "{}" }),
  ]) {
    const res = await handleRequest(req, baseEnv(), mockFetch());
    assert.equal(res.status, 404);
    assert.deepEqual(await res.json(), { ok: false, error: "Not found" });
    assert.equal(res.headers.get("Access-Control-Allow-Origin"), ORIGIN);
  }
});

test("invalid JSON gives 400 with CORS headers", async () => {
  const res = await handleRequest(post(null, { raw: "{not json" }), baseEnv(), mockFetch());
  assert.equal(res.status, 400);
  const j = await res.json();
  assert.equal(j.ok, false);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), ORIGIN);
});

test("body over 8 KB gives 413", async () => {
  const f = mockFetch();
  const big = { ...goodBody(), text: "x".repeat(9000) };
  const res = await handleRequest(post(big), baseEnv(), f);
  assert.equal(res.status, 413);
  assert.equal((await res.json()).ok, false);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), ORIGIN);
  assert.equal(f.calls.length, 0);
});

test("honeypot gives 200 ok and makes no fetch calls", async () => {
  const f = mockFetch();
  const res = await handleRequest(post({ ...goodBody(), website: "http://spam.example" }), baseEnv(), f);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
  assert.equal(f.calls.length, 0);
});

test("validation failure gives a friendly error and skips Turnstile", async () => {
  const f = mockFetch();
  const res = await handleRequest(post({ ...goodBody(), text: "short" }), baseEnv(), f);
  assert.equal(res.status, 400);
  const j = await res.json();
  assert.equal(j.ok, false);
  assert.ok(j.error.length > 0);
  assert.equal(f.calls.length, 0);
});

test("Turnstile failure gives 403", async () => {
  const f = mockFetch({ turnstile: false });
  const res = await handleRequest(post(goodBody()), baseEnv(), f);
  assert.equal(res.status, 403);
  assert.deepEqual(await res.json(), { ok: false, error: "Spam check failed. Please try again." });
  assert.equal(f.calls.length, 1);
  assert.ok(f.calls[0].url.includes("challenges.cloudflare.com"));
});

test("missing Turnstile token gives 403 without calling siteverify", async () => {
  const f = mockFetch();
  const body = goodBody();
  delete body.turnstileToken;
  const res = await handleRequest(post(body), baseEnv(), f);
  assert.equal(res.status, 403);
  assert.equal(f.calls.length, 0);
});

test("Turnstile receives secret, token and CF-Connecting-IP", async () => {
  const f = mockFetch();
  await handleRequest(post(goodBody()), { ...baseEnv(), DRY_RUN: "true" }, f);
  const form = f.calls[0].init.body;
  assert.equal(form.get("secret"), "tsecret");
  assert.equal(form.get("response"), "tok");
  assert.equal(form.get("remoteip"), "9.9.9.9");
});

test("DRY_RUN returns the review and does not call GitHub", async () => {
  const f = mockFetch();
  const res = await handleRequest(post(goodBody()), { ...baseEnv(), DRY_RUN: "true", GITHUB_TOKEN: undefined }, f);
  assert.equal(res.status, 200);
  const j = await res.json();
  assert.equal(j.ok, true);
  assert.equal(j.dryRun, true);
  assert.match(j.path, /^content\/reviews\/\d{4}-\d{2}-\d{2}-jose-muller-[a-z0-9]{6}\.json$/);
  assert.equal(j.review.published, false);
  assert.equal(j.review.source, "website");
  assert.equal(j.review.name, "José Müller");
  assert.equal(f.calls.length, 1); // Turnstile only
  assert.ok(!f.calls.some((c) => c.url.includes("api.github.com")));
});

test("GitHub 201 gives 200 and sends the right request", async () => {
  const f = mockFetch({ githubStatus: 201 });
  const res = await handleRequest(post(goodBody()), baseEnv(), f);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), ORIGIN);

  const gh = f.calls.find((c) => c.url.startsWith("https://api.github.com/"));
  assert.ok(gh);
  assert.match(
    gh.url,
    /^https:\/\/api\.github\.com\/repos\/F3rNaNDEZ57\/skylankatours\/contents\/content\/reviews\/\d{4}-\d{2}-\d{2}-jose-muller-[a-z0-9]{6}\.json$/,
  );
  assert.equal(gh.init.method, "PUT");
  assert.equal(gh.init.headers.Authorization, "Bearer ghp_secret_token_value");
  assert.equal(gh.init.headers.Accept, "application/vnd.github+json");
  assert.equal(gh.init.headers["X-GitHub-Api-Version"], "2022-11-28");
  assert.equal(gh.init.headers["User-Agent"], "skylanka-reviews-worker");
  assert.equal(gh.init.headers["Content-Type"], "application/json");

  const sent = JSON.parse(gh.init.body);
  assert.ok(sent.message.includes("[skip ci]"));
  assert.equal(sent.message, "New website review from José Müller (hidden until approved) [skip ci]");
  assert.equal(sent.branch, "main");
  assert.deepEqual(sent.committer, { name: "Website review form", email: "reviews-bot@users.noreply.github.com" });

  const decoded = new TextDecoder().decode(Uint8Array.from(atob(sent.content), (c) => c.charCodeAt(0)));
  const date = gh.url.match(/(\d{4}-\d{2}-\d{2})-jose/)[1];
  const expected =
    JSON.stringify(
      {
        name: "José Müller",
        country: "Germany",
        rating: 5,
        date,
        text: "Wonderful trip! Sigiriya at sunrise was unforgettable.\n\nThank you.",
        photo: "",
        video: "",
        source: "website",
        published: false,
      },
      null,
      2,
    ) + "\n";
  assert.equal(decoded, expected);
});

test("commit message truncates long names to 40 chars", async () => {
  const f = mockFetch();
  const name = "N".repeat(60);
  await handleRequest(post({ ...goodBody(), name }), baseEnv(), f);
  const gh = f.calls.find((c) => c.url.startsWith("https://api.github.com/"));
  assert.equal(
    JSON.parse(gh.init.body).message,
    `New website review from ${"N".repeat(40)} (hidden until approved) [skip ci]`,
  );
});

test("GitHub 422 gives 502 with friendly message and never logs the token", async () => {
  const logged = [];
  console.error = (...a) => logged.push(a.join(" "));
  const f = mockFetch({ githubStatus: 422, githubText: '{"message":"Invalid request"}' });
  const res = await handleRequest(post(goodBody()), baseEnv(), f);
  assert.equal(res.status, 502);
  assert.deepEqual(await res.json(), {
    ok: false,
    error: "Sorry, we couldn't save your review right now. Please try again later or send it on WhatsApp.",
  });
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), ORIGIN);
  assert.ok(logged.some((l) => l.includes("422") && l.includes("Invalid request")));
  assert.ok(!logged.some((l) => l.includes("ghp_secret_token_value")));
});

test("GitHub network error gives 502", async () => {
  console.error = () => {};
  const f = async (url) => {
    if (String(url).includes("challenges")) return new Response(JSON.stringify({ success: true }));
    throw new Error("network down");
  };
  const res = await handleRequest(post(goodBody()), baseEnv(), f);
  assert.equal(res.status, 502);
});

test("missing GITHUB_TOKEN outside dry run gives 500", async () => {
  console.error = () => {};
  const f = mockFetch();
  const res = await handleRequest(post(goodBody()), { ...baseEnv(), GITHUB_TOKEN: undefined }, f);
  assert.equal(res.status, 500);
  const j = await res.json();
  assert.equal(j.ok, false);
  assert.match(j.error, /couldn't save your review/);
  assert.ok(!f.calls.some((c) => c.url.includes("api.github.com")));
});

test("default export fetch uses globalThis.fetch", async () => {
  const realFetch = globalThis.fetch;
  const f = mockFetch();
  globalThis.fetch = f;
  try {
    const res = await worker.fetch(post(goodBody()), { ...baseEnv(), DRY_RUN: "true" }, {});
    assert.equal(res.status, 200);
    assert.equal((await res.json()).dryRun, true);
  } finally {
    globalThis.fetch = realFetch;
  }
});
