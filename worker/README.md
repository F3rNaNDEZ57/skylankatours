# skylanka-reviews

A small Cloudflare Worker that receives customer reviews from the website form
and commits each one to this GitHub repository as a hidden (unpublished) JSON
file in `content/reviews/`. The owner then approves the review in the CMS, which
flips `published` to `true`.

Each review becomes a file such as
`content/reviews/2026-12-06-jose-muller-k3x9ab.json`:

```json
{
  "name": "José Müller",
  "country": "Germany",
  "rating": 5,
  "date": "2026-12-06",
  "text": "Wonderful trip!",
  "photo": "",
  "video": "",
  "source": "website",
  "published": false
}
```

The commit message ends with `[skip ci]`, so a new review does not trigger a
site rebuild until it is approved.

## API

`POST /api/review` with `Content-Type: application/json`:

```json
{
  "name": "string, 2-60 chars, required",
  "country": "string, max 40 chars, optional",
  "rating": "integer 1-5 (the string \"5\" is accepted too)",
  "text": "string, 10-1500 chars, required",
  "consent": "boolean, must be true",
  "website": "honeypot, must be empty",
  "turnstileToken": "token from the Cloudflare Turnstile widget"
}
```

Responses are JSON: `{ "ok": true }` or `{ "ok": false, "error": "<message>" }`.
The error text is written to be shown to the visitor.

| Status | Meaning |
| --- | --- |
| 200 | Saved. Also returned (with nothing saved) when the honeypot is filled. |
| 400 | Invalid JSON, or a field failed validation (message says which). |
| 403 | Origin not allowed, or the Turnstile spam check failed. |
| 404 | Any method or path other than `POST /api/review`. |
| 413 | Body larger than 8 KB. |
| 500 | `GITHUB_TOKEN` is missing, or an unexpected error. |
| 502 | GitHub refused or could not be reached. Details go to the Worker log. |

`OPTIONS` on any path is the CORS preflight and returns 204. CORS headers are
sent only when the request `Origin` exactly matches an entry in
`ALLOWED_ORIGINS`. Links (`http://`, `https://`, `www.`) in name, country or
text are rejected. Text is stored exactly as typed (no HTML escaping); the site
must escape it when rendering.

With `DRY_RUN = "true"` the Worker validates and runs the Turnstile check, then
returns `{ ok: true, dryRun: true, path, review }` without calling GitHub.

## Configuration

Plain variables live in `wrangler.toml` under `[vars]`:

| Variable | Value |
| --- | --- |
| `GITHUB_REPO` | `F3rNaNDEZ57/skylankatours` |
| `GITHUB_BRANCH` | `main` |
| `REVIEWS_PATH` | `content/reviews` |
| `ALLOWED_ORIGINS` | comma-separated list of exact origins |
| `DRY_RUN` | `"true"` or `"false"` |

Secrets (never put these in the file):

- `GITHUB_TOKEN`
- `TURNSTILE_SECRET`

## Local development

```sh
cd worker
npm install
cp .dev.vars.example .dev.vars
npm run dev        # serves on http://localhost:8787
npm test           # unit tests, no network or account needed
```

`.dev.vars` is git-ignored. The example file uses Cloudflare's always-pass
Turnstile test secret (`1x0000000000000000000000000000000AA`) and
`DRY_RUN=true`, so nothing is written to GitHub. On the website side use
Cloudflare's matching test site key `1x00000000000000000000AA` (always passes)
while developing. Other test keys: `2x00000000000000000000AB` (site key) and
`2x0000000000000000000000000000000AA` (secret) always fail, which is useful for
testing the error path.

To try it:

```sh
curl -i http://localhost:8787/api/review \
  -H 'Origin: http://localhost:8080' -H 'Content-Type: application/json' \
  -d '{"name":"Test Guest","country":"UK","rating":5,"text":"Lovely trip, thank you!","consent":true,"website":"","turnstileToken":"x"}'
```

To test real GitHub writes locally, put a token in `GITHUB_TOKEN` and set
`DRY_RUN=false` in `.dev.vars`. This creates a real commit on the branch.

## Deploy

```sh
cd worker
npm install
npx wrangler login
npx wrangler deploy
npx wrangler secret put GITHUB_TOKEN
npx wrangler secret put TURNSTILE_SECRET
```

Make sure `DRY_RUN = "false"` in `wrangler.toml` before deploying. Then point
the website form at the Worker URL printed by `wrangler deploy`
(`https://skylanka-reviews.<your-subdomain>.workers.dev/api/review`).

### The GitHub token

Create a **fine-grained personal access token** (GitHub, Settings, Developer
settings, Personal access tokens, Fine-grained tokens) with:

- Repository access: **Only select repositories**, and select only
  `F3rNaNDEZ57/skylankatours`.
- Repository permissions: **Contents: Read and write**, and nothing else.

Choose the longest expiry GitHub allows and add a calendar reminder a few weeks
before it expires. When the token expires, reviews fail with a 502 and the
visitor is told to use WhatsApp; the Worker log shows the GitHub 401. Renew by
creating a new token and running `npx wrangler secret put GITHUB_TOKEN` again.

### Turnstile

Create a Turnstile widget in the Cloudflare dashboard, use its site key in the
website form and its secret as `TURNSTILE_SECRET`. Add the site hostnames to the
widget (for example `f3rnandez57.github.io`).

### When a custom domain is added

Update both of these, otherwise the form will stop working on the new domain:

1. `ALLOWED_ORIGINS` in `wrangler.toml` (add the new origin, such as
   `https://www.example.com`), then `npx wrangler deploy`.
2. The hostnames of the Turnstile widget in the Cloudflare dashboard.
