import { test } from "node:test";
import assert from "node:assert/strict";
import {
  validateReview,
  slugify,
  toBase64Utf8,
  makeFilename,
  randomId,
  colomboDate,
  buildReviewObject,
  serializeReview,
  verifyTurnstile,
  corsHeaders,
  parseAllowedOrigins,
} from "../src/lib.js";

const good = () => ({
  name: "Anna Schmidt",
  country: "Germany",
  rating: 5,
  text: "We had a wonderful trip around the island.",
  consent: true,
});

test("validateReview accepts a good review and trims", () => {
  const r = validateReview({ ...good(), name: "  Anna  ", country: " Germany ", text: "  Great trip, thank you!  " });
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, { name: "Anna", country: "Germany", rating: 5, text: "Great trip, thank you!" });
});

test("validateReview name rules", () => {
  assert.equal(validateReview({ ...good(), name: "" }).ok, false);
  assert.equal(validateReview({ ...good(), name: "   " }).ok, false);
  assert.equal(validateReview({ ...good(), name: "A" }).ok, false);
  assert.equal(validateReview({ ...good(), name: "Al" }).ok, true);
  assert.equal(validateReview({ ...good(), name: "x".repeat(60) }).ok, true);
  const long = validateReview({ ...good(), name: "x".repeat(61) });
  assert.equal(long.ok, false);
  assert.ok(long.error);
  assert.equal(validateReview({ ...good(), name: 42 }).ok, false);
});

test("validateReview country is optional, max 40", () => {
  assert.equal(validateReview({ ...good(), country: undefined }).value.country, "");
  assert.equal(validateReview({ ...good(), country: "" }).ok, true);
  assert.equal(validateReview({ ...good(), country: "c".repeat(40) }).ok, true);
  assert.equal(validateReview({ ...good(), country: "c".repeat(41) }).ok, false);
});

test("validateReview rating must be an integer 1-5, string accepted", () => {
  assert.equal(validateReview({ ...good(), rating: "5" }).value.rating, 5);
  assert.equal(validateReview({ ...good(), rating: 1 }).ok, true);
  for (const bad of [0, 6, 3.5, "abc", "", null, undefined, "4.5", NaN, true]) {
    assert.equal(validateReview({ ...good(), rating: bad }).ok, false, `rating ${String(bad)}`);
  }
});

test("validateReview text length 10-1500", () => {
  assert.equal(validateReview({ ...good(), text: "123456789" }).ok, false);
  assert.equal(validateReview({ ...good(), text: "1234567890" }).ok, true);
  assert.equal(validateReview({ ...good(), text: "t".repeat(1500) }).ok, true);
  assert.equal(validateReview({ ...good(), text: "t".repeat(1501) }).ok, false);
  assert.equal(validateReview({ ...good(), text: "" }).ok, false);
  assert.equal(validateReview({ ...good(), text: undefined }).ok, false);
});

test("validateReview consent must be exactly true", () => {
  assert.equal(validateReview({ ...good(), consent: false }).ok, false);
  assert.equal(validateReview({ ...good(), consent: "true" }).ok, false);
  assert.equal(validateReview({ ...good(), consent: 1 }).ok, false);
  assert.equal(validateReview({ ...good(), consent: undefined }).ok, false);
});

test("validateReview rejects links in name, country and text", () => {
  const msg = "Please remove links from your review.";
  for (const field of ["name", "country", "text"]) {
    for (const link of ["see http://x.com", "see HTTPS://x.com", "visit www.example.com", "Www.foo.lk"]) {
      const body = { ...good(), [field]: field === "text" ? `Nice trip, ${link}` : link };
      const r = validateReview(body);
      assert.equal(r.ok, false, `${field}: ${link}`);
      assert.equal(r.error, msg);
    }
  }
});

test("validateReview strips control chars, keeps newlines, collapses blank lines", () => {
  const r = validateReview({
    ...good(),
    name: "An\u0000na\u0007",
    text: "Line one is here.\n\n\n\n\nLine\u0001 two\u007F is here.\r\nLine three.\tEnd",
  });
  assert.equal(r.ok, true);
  assert.equal(r.value.name, "Anna");
  assert.equal(r.value.text, "Line one is here.\n\nLine two is here.\nLine three.End");
});

test("validateReview does not escape HTML", () => {
  const r = validateReview({ ...good(), name: "Tom <b>&</b> Jo", text: "Loved <i>every</i> minute & more!" });
  assert.equal(r.value.name, "Tom <b>&</b> Jo");
  assert.equal(r.value.text, "Loved <i>every</i> minute & more!");
});

test("validateReview rejects non-object bodies", () => {
  for (const b of [null, undefined, "x", 5, []]) assert.equal(validateReview(b).ok, false);
});

test("slugify", () => {
  assert.equal(slugify("සුනිල් පෙරේරා"), "guest");
  assert.equal(slugify("தமிழ்"), "guest");
  assert.equal(slugify(""), "guest");
  assert.equal(slugify("José Müller"), "jose-muller");
  assert.equal(slugify("  --Anna  &  Bob!!  "), "anna-bob");
  const long = slugify("a".repeat(100));
  assert.equal(long.length, 30);
  assert.ok(slugify("abcdefghi jklmnopqrstu vwxyz abc def").length <= 30);
});

test("toBase64Utf8 round-trips non-ASCII", () => {
  const s = "José Müller, සුනිල්, தமிழ், 日本語 🌴\nline 2";
  const decoded = new TextDecoder().decode(Uint8Array.from(atob(toBase64Utf8(s)), (c) => c.charCodeAt(0)));
  assert.equal(decoded, s);
  assert.equal(toBase64Utf8("hello"), Buffer.from("hello").toString("base64"));
  const big = "é".repeat(50000);
  assert.equal(toBase64Utf8(big), Buffer.from(big).toString("base64"));
});

test("randomId and filename pattern", () => {
  assert.match(randomId(), /^[a-z0-9]{6}$/);
  assert.match(makeFilename("2026-12-06", "José Müller"), /^2026-12-06-jose-muller-[a-z0-9]{6}\.json$/);
  assert.match(makeFilename("2026-12-06", "සුනිල්"), /^2026-12-06-guest-[a-z0-9]{6}\.json$/);
  assert.equal(makeFilename("2026-12-06", "Ann", "abc123"), "2026-12-06-ann-abc123.json");
});

test("colomboDate uses Asia/Colombo (UTC+5:30)", () => {
  assert.equal(colomboDate(new Date("2026-12-05T20:00:00Z")), "2026-12-06");
  assert.equal(colomboDate(new Date("2026-12-05T18:00:00Z")), "2026-12-05");
  assert.match(colomboDate(), /^\d{4}-\d{2}-\d{2}$/);
});

test("stored object has exact key order and trailing newline", () => {
  const obj = buildReviewObject({ name: "A B", country: "", rating: 4, text: "Good trip indeed." }, "2026-12-06");
  assert.deepEqual(Object.keys(obj), ["name", "country", "rating", "date", "text", "photo", "video", "source", "published"]);
  const out = serializeReview(obj);
  assert.ok(out.endsWith("}\n"));
  assert.equal(out, JSON.stringify(obj, null, 2) + "\n");
});

test("verifyTurnstile", async () => {
  const calls = [];
  const mk = (success) => async (url, init) => {
    calls.push({ url, init });
    return new Response(JSON.stringify({ success }), { status: 200 });
  };
  assert.equal(await verifyTurnstile("tok", "sec", "1.2.3.4", mk(true)), true);
  assert.equal(calls[0].url, "https://challenges.cloudflare.com/turnstile/v0/siteverify");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.body.get("secret"), "sec");
  assert.equal(calls[0].init.body.get("response"), "tok");
  assert.equal(calls[0].init.body.get("remoteip"), "1.2.3.4");
  assert.equal(await verifyTurnstile("tok", "sec", "1.2.3.4", mk(false)), false);
  assert.equal(await verifyTurnstile("", "sec", "ip", mk(true)), false);
  assert.equal(await verifyTurnstile("tok", "", "ip", mk(true)), false);
  assert.equal(await verifyTurnstile("tok", "sec", "ip", async () => { throw new Error("net"); }), false);
  assert.equal(await verifyTurnstile("tok", "sec", "ip", async () => new Response("<html>", { status: 500 })), false);
});

test("cors helpers", () => {
  const allowed = parseAllowedOrigins(" https://a.example , http://localhost:8080 ,");
  assert.deepEqual(allowed, ["https://a.example", "http://localhost:8080"]);
  assert.deepEqual(corsHeaders("https://evil.example", allowed), {});
  assert.deepEqual(corsHeaders(null, allowed), {});
  assert.equal(corsHeaders("https://a.example", allowed)["Access-Control-Allow-Origin"], "https://a.example");
});
