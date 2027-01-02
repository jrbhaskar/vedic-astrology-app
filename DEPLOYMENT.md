# Spanchang Deployment Guide

Complete instructions for building, staging, and deploying **Spanchang** (`https://spanchang.com`) to Google Cloud Run.

> **Security Note:** Never commit real API keys, Firebase private keys, OAuth tokens, `.env` files, or service account JSON files to git. Use placeholders locally or configure secrets directly in your Cloud Run service environment / Secret Manager.

## 1. Prerequisites
- Python 3.12+ (for local backend dev/tests; `services/astro-engine/.venv`)
- Node.js 22+ & `npm` (for `web/`)
- Google Cloud CLI (`gcloud`) signed in to the target GCP project
- Firebase project configured with Google Sign-In & Firestore (`loyal-aspect-94flp` / `jyotish-studio-db`)

## 2. Environment Variables (Placeholders)
Create `web/.env` locally if you need to override frontend config (never commit `.env`):
```env
VITE_ADSENSE_CLIENT=<YOUR_ADSENSE_CLIENT_ID_IF_ENABLED>
```

Backend environment variables on Cloud Run:
- `PYTHONPATH=./vendor:.` (set via `--update-env-vars`)

## 3. Local Build & Test
### Backend (`services/astro-engine`)
```bash
cd services/astro-engine
.venv/bin/pytest -q
```

### Frontend (`web`)
```bash
cd web
npm ci
npm run build   # runs tsc -b && vite build
```

## 4. Stage Artifacts for Cloud Run
From the repository root:
```bash
rm -rf deploy/cloudrun/app deploy/cloudrun/static
cp -r services/astro-engine/app deploy/cloudrun/app
cp -r web/dist deploy/cloudrun/static
find deploy/cloudrun/app -name __pycache__ -exec rm -rf {} +
```
*(Do not commit `deploy/cloudrun/app/`, `deploy/cloudrun/static/`, or `deploy/cloudrun/vendor/`.)*

## 5. Deploy to Google Cloud Run
Run from `deploy/cloudrun`:
```bash
cd deploy/cloudrun
gcloud alpha run deploy jyotish-studio \
  --project=loyal-aspect-94flp \
  --source . \
  --no-build \
  --base-image=google-24-full/python314 \
  --run-upload \
  --region=asia-southeast1 \
  --allow-unauthenticated \
  --max=1 \
  --no-cpu-boost \
  --update-env-vars PYTHONPATH=./vendor:. \
  --labels=managed-by=antigravity \
  --quiet
```

## 6. Custom Domain & DNS (`spanchang.com`)
DNS is managed on Cloudflare (**DNS only** / grey cloud for Cloud Run records):
- **A records:** `216.239.32.21`, `216.239.34.21`, `216.239.36.21`, `216.239.38.21`
- **AAAA records:** `2001:4860:4802:32::15`, `2001:4860:4802:34::15`, `2001:4860:4802:36::15`, `2001:4860:4802:38::15`
- **CNAME (`www`):** `ghs.googlehosted.com.`
- **Firebase Authorized Domains:** Add `spanchang.com` and `www.spanchang.com` in Firebase Console → Authentication → Settings → Authorized domains.

## 7. Post-Deploy Smoke Checks
```bash
curl -sI https://spanchang.com | head -n 5
curl -sI https://spanchang.com/diksha | head -n 5
curl -sI https://spanchang.com/muhurat | head -n 5
curl -sI https://spanchang.com/vrats | head -n 5
curl -s https://spanchang.com | grep -o "G-3DQT4GTTHE"
```
