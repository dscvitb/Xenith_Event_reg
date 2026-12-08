# Xenith 2.0 backend (Go)

REST API for the Xenith 2.0 frontend: Go + chi, PostgreSQL on AWS RDS, private S3 bucket for payment
screenshots, Firebase **Google-only** sign-in restricted to `@vitbhopal.ac.in`.

It implements exactly the endpoints, JSON shapes and error codes the frontend already uses
(`lib/api.ts`, `lib/errors.ts`, `types/index.ts`), so turning off mock mode is the only frontend change.

## How it fits together

```
Browser ── Google popup (Firebase) ──> Firebase ID token
   │                                         │
   └── POST /auth/login {id_token} ──────────┘
         API verifies the token (RS256, Google certs, aud/iss/exp, provider=google.com,
         email_verified, email ends with @vitbhopal.ac.in) -> upserts user -> returns its own
         session JWT. Every later call sends  Authorization: Bearer <session JWT>.

Upload:  POST /payments/upload-url -> presigned S3 PUT (JPG/PNG, <=5 MB, type+length signed)
         browser PUTs straight to S3 -> POST /registrations {payment_s3_key}
         API checks the key belongs to that user and HEADs S3 (exists, image, size).
View:    admin GET /payments/:id/view-url -> 60 s presigned GET. The bucket is never public.
Check-in: POST /scan is one atomic UPDATE ... WHERE checked_in=false, so a ticket works once,
          even if two volunteers scan at the same instant.
```

Roles (student / volunteer / admin) live in Postgres and are re-read on every request, so removing
someone from staff takes effect immediately. Admin-added emails get their role on first Google sign-in.

## Endpoints

| Method | Path | Who |
|---|---|---|
| POST | `/auth/login` | public (rate limited) |
| GET | `/auth/me`, POST `/auth/logout` | signed in |
| GET | `/events/current` | public |
| PATCH | `/events/:id`, `/events/:id/registration` | admin |
| POST | `/payments/upload-url` | signed in |
| GET | `/payments/:registrationId/view-url` | admin |
| POST | `/registrations` | student |
| GET | `/registrations/me`, `/qr/me` | signed in |
| GET | `/registrations`, `/registrations/:id` | admin |
| PATCH | `/registrations/:id/approve`, `/registrations/:id/reject` | admin |
| DELETE | `/registrations/:id` | admin |
| POST | `/scan`, GET `/scan/stats` | volunteer, admin |
| GET | `/admin/stats`, `/admin/export?status=` (CSV) | admin |
| GET/POST/DELETE | `/admin/volunteers` | admin |
| GET | `/healthz` | public |

Errors are `{"error":{"code","message","details"}}`; validation errors put `field -> message` in `details`.

## Setup

### 1. Firebase (Google login only)
1. Firebase console > create/select a project > **Authentication > Sign-in method > Google > Enable**
   (leave every other provider off).
2. **Authentication > Settings > Authorized domains**: add your frontend domain (and `localhost`).
3. Project settings > General: copy the **Project ID** -> `FIREBASE_PROJECT_ID`, and the web app keys ->
   the frontend's `NEXT_PUBLIC_FIREBASE_*`.
No service-account key is needed: the API verifies tokens against Google's public certificates.

### 2. RDS PostgreSQL
Create a PostgreSQL 14+ instance, a database `xenith` and a user. Allow inbound 5432 from the API's
security group only. Set `DATABASE_URL=postgres://USER:PASS@HOST:5432/xenith?sslmode=require`.
Tables are created automatically on startup (`internal/db/migrations`, run under an advisory lock).

### 3. S3
1. Create a bucket (Block all public access = ON, default encryption on).
2. Apply `deploy/s3-cors.json` (set your real frontend origin). Without CORS the browser PUT fails.
3. Give the API an IAM role/user with `deploy/iam-policy.json` (edit the bucket name).
4. Optional lifecycle rule: nothing is needed for correctness; orphaned uploads are tiny.

### 4. Run
```bash
cp .env.example .env      # fill it in
make tidy                 # downloads dependencies, writes go.sum (needs internet)
make run                  # or: docker build -t xenith-api . && docker run --env-file .env -p 8080:8080 xenith-api
curl localhost:8080/healthz
```
Local without Firebase: `docker compose up -d db`, set `AUTH_ALLOW_DEMO=true` and the compose
`DATABASE_URL` (`postgres://xenith:xenith@localhost:5432/xenith?sslmode=disable`). The server refuses
`AUTH_ALLOW_DEMO=true` when `APP_ENV=production`.

### 5. Point the frontend at it (`.env.local`)
```
NEXT_PUBLIC_API_URL=https://api.your-domain.com
NEXT_PUBLIC_USE_MOCK_API=false
NEXT_PUBLIC_COLLEGE_DOMAIN=vitbhopal.ac.in
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
```
Add the frontend origin to `ALLOWED_ORIGINS` on the API.

### First admin
Put your email in `BOOTSTRAP_ADMIN_EMAILS`; you become admin on first Google sign-in. After that,
add volunteers and other admins from the Staff tab.

## Deploying
The Docker image is a small static binary. Run it on ECS Fargate, App Runner or EC2 behind HTTPS
(ALB or App Runner's built-in TLS), attach the IAM role, put secrets in Secrets Manager/SSM, set
`APP_ENV=production` and `TRUST_PROXY=true`.

## Notes
- Never commit `.env`. Rotate `JWT_SECRET` to sign everyone out.
- Sessions are stateless JWTs (7 days); logout clears the client token.
- Dependencies are resolved with `go mod tidy` (no `go.sum` is bundled).
- Layout: `cmd/server` (entry), `internal/api` (handlers), `internal/store` (SQL), `internal/auth`
  (Firebase verify + sessions), `internal/storage` (S3), `internal/db` (pool + migrations).
