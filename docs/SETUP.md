# One-time setup (for whoever manages the site)

Your uncle never needs this page. His guide is [UNCLE-GUIDE.md](UNCLE-GUIDE.md).

Everything here is free. Only a custom domain costs money.

## How it fits together

```
Uncle's phone ──► Pages CMS (app.pagescms.org) ──► saves JSON files in this GitHub repo
                                                        │
Visitor's review form ──► Cloudflare Worker ────────────┤  (saved hidden: "published": false)
                                                        ▼
                                  GitHub Actions builds the site (Eleventy) ──► GitHub Pages
```

| What | Where it lives |
|---|---|
| Business details, phones, WhatsApp, email | `content/settings.json` |
| Fare estimator rates and routes | `content/fares.json` |
| Vehicles | `content/vehicles/*.json` |
| Tour packages | `content/tours/*.json` |
| Reviews (one file each) | `content/reviews/*.json` |
| Uploaded photos | `src/images/uploads/` |
| Review form service settings | `src/_data/tech.json` (not editable in the CMS) |
| Review form service code | `worker/` |

---

## 1. Give your uncle the editor (Pages CMS)

1. Open **https://app.pagescms.org** and choose **Sign in with GitHub**. Use the account that owns the repo (`F3rNaNDEZ57`).
2. When it asks, install the Pages CMS GitHub app. Choose **Only select repositories → skylankatours**.
3. Open the `skylankatours` project. Check that you can see **Reviews, Vehicles, Tour packages, Business details, Fare estimator** and **Photos**.
4. Open the project's **Collaborators** settings and invite your uncle's email address. He signs in with that email; he does **not** need a GitHub account.
5. Send him [UNCLE-GUIDE.md](UNCLE-GUIDE.md).

## 2. Turn on the visitor review form (Cloudflare, free)

Until you finish this section, the "Leave a review" form sends the review to your uncle on WhatsApp instead.

### a. Cloudflare account and spam check
1. Create a free account at **https://dash.cloudflare.com/sign-up**.
2. In the dashboard open **Turnstile → Add widget**:
   - Name: `Sky Lanka reviews`
   - Hostnames: `f3rnandez57.github.io`. Add your own domain here later.
   - Widget mode: **Managed**
3. Keep the **Site key** (public) and the **Secret key** (private) for the steps below.

### b. A GitHub token that can only add reviews
1. Open **https://github.com/settings/personal-access-tokens/new** (a fine-grained token).
2. Repository access: **Only select repositories → skylankatours**.
3. Permissions → Repository permissions → **Contents: Read and write**. Leave everything else alone.
4. Expiration: pick the longest option, and put a reminder in your calendar to renew it.
5. Generate the token and copy it. You'll paste it once in the next step.

### c. Deploy the review service
Run these in a terminal, from the repo folder:

```bash
cd worker
```

```bash
npm install
```

```bash
npx wrangler login
```

```bash
npx wrangler deploy
```

`deploy` prints the service address, for example `https://skylanka-reviews.<your-name>.workers.dev`. Then store the two secrets. Paste each one when asked; it is never written into the repo:

```bash
npx wrangler secret put GITHUB_TOKEN
```

```bash
npx wrangler secret put TURNSTILE_SECRET
```

### d. Connect the website to it
Put the service address and the Turnstile **site key** into `src/_data/tech.json`:

```json
{
  "reviewsEndpoint": "https://skylanka-reviews.<your-name>.workers.dev",
  "turnstileSiteKey": "<site key>",
  "siteUrl": "https://f3rnandez57.github.io/skylankatours/"
}
```

Commit and push to `main`, or ask Claude to do it. The site rebuilds in about a minute.

### e. Test it
Send a test review from the live site. It should appear in Pages CMS under **Reviews** with **Show on website** switched off. Delete it afterwards.

## 3. Google reviews

1. Create or claim the business at **https://business.google.com**. Google verifies it by phone, video or postcard.
2. Copy its **"Ask for reviews"** share link.
3. Paste it into Pages CMS → **Business details → Google review link**. A "Review us on Google" button then appears on the site.

## 4. When you buy a domain

1. GitHub repo → **Settings → Pages → Custom domain**: enter `www.yourdomain.com`.
2. At your registrar: a `CNAME` for `www` → `f3rnandez57.github.io`, and `A` records for `@` → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`. Then tick **Enforce HTTPS**.
3. Review form: add the domain to `ALLOWED_ORIGINS` in `worker/wrangler.toml` and run `npx wrangler deploy` again. Add it to the Turnstile widget's hostnames, and update `siteUrl` in `src/_data/tech.json`.

The site's links and images adjust to the domain automatically.

## Things to keep an eye on

- **The GitHub token expires.** When it does, website reviews stop saving and the form shows an error. Make a new token (step 2b) and run `npx wrangler secret put GITHUB_TOKEN` again.
- **Hidden reviews are visible in the GitHub repo.** They don't appear on the site until your uncle switches them on, but the repo is public, so anyone browsing GitHub can read them. That's why the form never asks for email or phone numbers.
- **Customer permission:** before your uncle posts someone's name, photo or video, he should ask the customer. A WhatsApp "yes" is enough to keep as a record.
