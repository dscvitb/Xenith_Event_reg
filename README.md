# Xenith 2.0

> Registration, payment verification and QR entry for **Xenith 2.0**, a stand-up comedy night presented by [DSC, the Data Science Club](https://dsc-vitb.vercel.app/) of VIT Bhopal.



## Table of contents

1. [Features](#features)
2. [Architecture](#architecture)
3. [User flows](#user-flows)
4. [Tech stack](#tech-stack)
5. [Project structure](#project-structure)
6. [Quick start](#quick-start)
7. [Environment variables](#environment-variables)
8. [External services setup](#external-services-setup)
9. [Frontend guide](#frontend-guide)
10. [Backend guide](#backend-guide)
11. [API reference](#api-reference)
12. [Database](#database)
13. [Security](#security)
14. [Design system](#design-system)
15. [Deployment](#deployment)
16. [Event-day checklist](#event-day-checklist)
17. [Troubleshooting](#troubleshooting)
18. [Known issues](#known-issues)
19. [Contributing](#contributing)
20. [Team](#team)

---

## Features

### Students
- Google sign-in, restricted to `@vitbhopal.ac.in`.
- Two-step registration: personal details, then UPI payment (QR, transaction ID, screenshot).
- Upload progress bar. JPG or PNG, up to 5 MB.
- Dashboard with `PENDING`, `APPROVED` or `REJECTED` status. It refreshes every 30 seconds while waiting.
- Rejection reason shown, with pre-filled resubmission.
- QR ticket (downloadable) and a 1080×1920 story card with no QR or contact details.

### Admins
- Live counts: total, pending, approved, rejected, checked in.
- Search, filter and paginate registrations.
- Review each payment screenshot, then approve, reject (with reason) or delete.
- Approve selected rows, or approve every pending registration at once.
- Export as CSV, styled Excel or styled PDF.
- Edit event details and open or close registration.
- Add or remove volunteers and admins.

### Volunteers
- Camera QR scanner with a full-screen valid or denied result.
- Live approved and checked-in counters.
- Upload a QR image from the gallery (see [Known issues](#known-issues)).

---

## Architecture

```mermaid
flowchart LR
    U[Browser<br/>Next.js app] -->|Google popup| F[Firebase Auth]
    U -->|REST + Bearer JWT| A[Go API<br/>chi router]
    A -->|verify ID token<br/>public certs| G[Google certificates]
    A -->|SQL via pgx| D[(PostgreSQL<br/>AWS RDS)]
    A -->|presign / head / delete| S[(Private S3 bucket)]
    U -->|presigned PUT / GET| S
```

| Layer | Responsibility |
|---|---|
| Next.js frontend | UI, client-side validation, route guarding, exports, QR scanning |
| Go API | Authentication, authorisation, validation, business rules, QR generation |
| PostgreSQL | Users, events, registrations, upload ownership |
| S3 | Payment screenshots (private, accessed only through short-lived URLs) |
| Firebase | Google identity only |

The frontend can also run **without any backend**, using an in-browser mock (`frontend/lib/mock-backend.ts`).

---

## User flows

### Sign-in

```mermaid
sequenceDiagram
    participant B as Browser
    participant F as Firebase
    participant A as Go API
    participant D as Postgres
    B->>F: Google popup
    F-->>B: Firebase ID token
    B->>A: POST /auth/login {id_token}
    A->>A: Verify signature, aud, iss, exp, provider, email, domain
    A->>D: Upsert user
    A-->>B: {token, user}
    B->>A: Later requests with Authorization: Bearer token
```

### Registration and payment upload

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as Go API
    participant S as S3
    participant D as Postgres
    B->>A: POST /payments/upload-url
    A->>D: Record key and owner
    A-->>B: {upload_url, key, expires_in}
    B->>S: PUT file
    B->>A: POST /registrations {..., payment_s3_key}
    A->>D: Check key ownership
    A->>S: HEAD object (exists, type, size)
    A->>D: Insert registration (PENDING)
    A-->>B: Registration
```

### Registration lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING: submit
    PENDING --> APPROVED: admin approves (QR token issued)
    PENDING --> REJECTED: admin rejects (reason required)
    REJECTED --> PENDING: student resubmits with a new screenshot
    REJECTED --> APPROVED: admin approves
    APPROVED --> REJECTED: admin rejects (only if not checked in)
    APPROVED --> CHECKED_IN: scanned at the door
    CHECKED_IN --> [*]
```

`CHECKED_IN` is not a database status. It is the `checked_in` flag on an `APPROVED` registration.

---

## Tech stack

### Frontend

| Tool | Version | Use |
|---|---|---|
| Next.js (App Router, Cache Components) | 16.5.0 | Framework |
| React | 19.3.1 | UI |
| TypeScript | 5 | Types |
| Tailwind CSS | 4.3.3 | Styling |
| Motion | 15 | Animation |
| Firebase JS SDK | 13 | Google sign-in |
| html5-qrcode | 2.3.8 | Camera scanning |
| qrcode | 1.5.4 | QR images in mock mode |
| ExcelJS, file-saver | 4.4, 2.0 | Excel export |
| jsPDF, jspdf-autotable | 4.2, 5.0 | PDF export |
| pnpm | 12.25.1 | Package manager |

### Backend

| Tool | Use |
|---|---|
| Go 1.25 | Language |
| chi, cors, httprate | Routing, CORS, rate limiting |
| pgx v5 | PostgreSQL driver and pool |
| golang-jwt v5 | Session and Firebase token verification |
| AWS SDK for Go v2 | S3 |
| skip2/go-qrcode | QR PNG generation |
| godotenv | Local `.env` loading |

---

## Project structure

```
.
├── README.md
├── backend/
│   ├── cmd/server/main.go          # Entry point, graceful shutdown
│   ├── internal/
│   │   ├── api/                    # HTTP handlers, middleware, router
│   │   ├── auth/                   # Firebase verification, session JWT
│   │   ├── config/                 # Environment loading and validation
│   │   ├── db/                     # Pool, embedded migrations
│   │   ├── httpx/                  # JSON helpers, error codes
│   │   ├── models/                 # Shared structs
│   │   ├── storage/                # S3 operations
│   │   └── store/                  # SQL queries
│   ├── deploy/                     # IAM policy, S3 CORS
│   ├── .env.example
│   ├── Dockerfile
│   ├── Makefile
│   └── go.mod
└── frontend/
    ├── app/
    │   ├── page.tsx                # Home
    │   ├── login/                  # Sign in
    │   ├── register/               # Two-step registration
    │   ├── dashboard/              # Status, QR ticket, story card
    │   ├── admin/                  # Admin desk
    │   ├── scan/                   # Door scanner
    │   ├── layout.tsx
    │   └── globals.css             # Theme tokens
    ├── components/
    │   ├── admin/                  # Registrations, review, event, staff, demo tools
    │   ├── ui/                     # Shared UI kit and toasts
    │   └── Navbar, Presenters, Stage, ProtectedRoute, StoryCard, MotionProvider
    ├── hooks/                      # useAuth, useApi, useEvent, useRegistration
    ├── lib/                        # api, mock-backend, firebase, config, errors, utils, exporters
    ├── types/                      # Shared types (snake_case)
    ├── public/                     # Logos and the payment QR
    ├── proxy.ts                    # Route guard
    ├── DESIGN.md
    └── PRODUCT.md
```

---

## Quick start

### Prerequisites

| Need | For |
|---|---|
| Node.js 22.13+ and pnpm 12.25.1 | Frontend |
| Go 1.25+ | Backend |
| PostgreSQL 14+ (local or RDS) | Backend |
| An AWS S3 bucket | Backend (required even locally) |
| A Firebase project | Real Google sign-in only |

```bash
npm install -g pnpm@12.25.1
```

### Option A: frontend only (demo mode)

No backend, database or Firebase needed.

```bash
cd frontend
cp .env.example .env.local
pnpm install
pnpm dev
```

Open <http://localhost:3000>.

| Demo account | Lands on |
|---|---|
| `student@vitbhopal.ac.in` | `/dashboard` |
| `volunteer@vitbhopal.ac.in` | `/scan` |
| `admin@vitbhopal.ac.in` | `/admin` |

On `/admin`, use **Add sample registrations** for test data and **Reset demo data** to wipe it. You can also run `window.__xenithResetMock()` in the browser console.

> Submitting a new registration currently fails in demo mode. See [Known issues](#known-issues).

### Option B: full stack locally

**1. Start PostgreSQL**

```bash
docker run -d --name xenith-db \
  -e POSTGRES_USER=xenith -e POSTGRES_PASSWORD=xenith -e POSTGRES_DB=xenith \
  -p 5432:5432 postgres:16
```

**2. Start the API**

```bash
cd backend
cp .env.example .env
```

Minimum local values:

```env
APP_ENV=development
PORT=8080
DATABASE_URL=postgres://xenith:xenith@localhost:5432/xenith?sslmode=disable
JWT_SECRET=replace-with-output-of-openssl-rand-hex-32
AWS_REGION=ap-south-1
S3_BUCKET=your-bucket-name
AWS_ACCESS_KEY_ID=your-key
AWS_SECRET_ACCESS_KEY=your-secret
COLLEGE_DOMAIN=vitbhopal.ac.in
BOOTSTRAP_ADMIN_EMAILS=you@vitbhopal.ac.in
ALLOWED_ORIGINS=http://localhost:3000
AUTH_ALLOW_DEMO=true
```

```bash
make run
curl localhost:8080/healthz     # {"status":"ok"}
```

Migrations run automatically at startup.

**3. Point the frontend at it** (`frontend/.env.local`)

```env
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_USE_MOCK_API=false
NEXT_PUBLIC_COLLEGE_DOMAIN=vitbhopal.ac.in
```

```bash
cd frontend
pnpm dev
```

With no Firebase keys, the frontend sends `demo:<email>` tokens, which the API accepts only when `AUTH_ALLOW_DEMO=true`.

### Scripts

| Where | Command | Description |
|---|---|---|
| `frontend/` | `pnpm dev` | Development server |
| `frontend/` | `pnpm build` | Production build |
| `frontend/` | `pnpm start` | Serve the build |
| `frontend/` | `pnpm lint` | ESLint |
| `backend/` | `make tidy` | Resolve Go modules |
| `backend/` | `make run` | Tidy, load `.env`, run |
| `backend/` | `make build` | Binary at `bin/xenith-api` |
| `backend/` | `make vet` | `go vet` |
| `backend/` | `make docker` | Build the image |

---

## Environment variables

### Frontend (`.env.local`)

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | empty | API base URL. Empty means mock mode. |
| `NEXT_PUBLIC_USE_MOCK_API` | `true` in the example file | `true` forces the mock backend. |
| `NEXT_PUBLIC_COLLEGE_DOMAIN` | `vitbhopal.ac.in` | Allowed email domain. |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | empty | Firebase web config. |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | empty | Firebase web config. |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | empty | Firebase web config. |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | empty | Firebase web config. |

`NEXT_PUBLIC_*` values are public and built into the bundle. Never put secrets in them.

### Backend (`.env`)

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `DATABASE_URL` | Yes | | Postgres URL. Use `sslmode=require` on RDS. |
| `JWT_SECRET` | Yes | | At least 32 characters. |
| `S3_BUCKET` | Yes | | Screenshot bucket. |
| `FIREBASE_PROJECT_ID` | Yes, unless demo auth | | Token audience and issuer. |
| `APP_ENV` | No | `development` | Set to `production` when deployed. |
| `PORT` | No | `8080` | Listen port. |
| `AWS_REGION` | No | `ap-south-1` | Bucket region. |
| `AWS_ACCESS_KEY_ID` | No | | Local only. Use an IAM role on AWS. |
| `AWS_SECRET_ACCESS_KEY` | No | | Local only. |
| `SESSION_TTL_HOURS` | No | `168` | Session lifetime. |
| `COLLEGE_DOMAIN` | No | `vitbhopal.ac.in` | Allowed email domain. |
| `BOOTSTRAP_ADMIN_EMAILS` | No | | Comma-separated first admins. |
| `ALLOWED_ORIGINS` | No | `http://localhost:3000` | CORS origins, no trailing slash. |
| `TRUST_PROXY` | No | `false` | `true` behind a load balancer. |
| `AUTH_ALLOW_DEMO` | No | `false` | Local only. Refused when `APP_ENV=production`. |

---

## External services setup

### Firebase
1. Create or select a project.
2. **Authentication → Sign-in method →** enable **Google** only.
3. **Authentication → Settings → Authorized domains:** add `localhost` and your production domain.
4. Copy the web app config into the frontend variables.
5. Copy the project ID into `FIREBASE_PROJECT_ID`.

No service-account key is needed.

### PostgreSQL on RDS
1. Create a PostgreSQL 14+ instance with a database named `xenith`.
2. Allow inbound port 5432 from the API's security group only.
3. Set `DATABASE_URL=postgres://USER:PASS@HOST:5432/xenith?sslmode=require`.

### S3
1. Create a bucket with **Block all public access** on and default encryption enabled.
2. Apply `backend/deploy/s3-cors.json` with your real frontend origin.
3. Attach `backend/deploy/iam-policy.json` to the API's role, replacing `YOUR-BUCKET`.

Without the CORS rule, browser uploads fail.

---

## Frontend guide

### Routes

| Route | Access | Description |
|---|---|---|
| `/` | Public | Hero, event facts, how it works |
| `/login` | Public | Google or demo sign-in |
| `/register` | Student, admin | Two-step registration |
| `/dashboard` | Student, admin | Status, ticket, story card |
| `/admin` | Admin | Registrations, event, staff |
| `/scan` | Volunteer, admin | Door scanner |

### Access control

1. `proxy.ts` redirects signed-out visitors to `/login?next=...` using routing cookies.
2. `ProtectedRoute` checks the role in the browser.
3. **The Go API is the real enforcement point.** The first two are for user experience only.

### Hooks

| Hook | Returns |
|---|---|
| `useAuth()` | `user`, `role`, `status`, `hasRole`, sign-in and sign-out functions |
| `useApi(fetcher, deps, opts)` | `data`, `error`, `loading`, `refresh`, `setData` |
| `useEvent()` | `event`, `error`, `loading`, `refresh`, `setEvent` |
| `useRegistration()` | `registration` (`undefined` loading, `null` none) and status flags |
| `useQrTicket(approved)` | `ticket`, `error`, `loading`, `refresh` |

### Calling the API

Always use `api` from `lib/api.ts`, so the same code works with the mock and the real backend.

```ts
import { api } from "@/lib/api";
import { getErrorMessage, isApiError, ErrorCode } from "@/lib/errors";

try {
  await api.registrations.approve(id);
} catch (err) {
  if (isApiError(err) && err.code === ErrorCode.NOT_FOUND) {
    // handle a missing registration
  }
  console.error(getErrorMessage(err));
}
```

### UI kit (`components/ui/ui.tsx`)

`Button`, `ButtonLink`, `Arrow`, `Container`, `Card`, `CardHeader`, `CardBody`, `PageHeader`, `Label`, `Field`, `Input`, `Select`, `Textarea`, `Badge`, `StatusBadge`, `CheckedInBadge`, `Alert`, `Spinner`, `PageLoader`, `Skeleton`, `EmptyState`, `DetailRow`, `Modal`.

Toasts: `toast.success | error | info | warning(title, description?)`.

---

## Backend guide

### Request pipeline

```
RequestID → RealIP (if TRUST_PROXY) → Recoverer → Timeout (30s) → CORS → Access log
          → authenticate → role check → handler
```

- Logs are structured JSON on stdout.
- The user is re-read from the database on every authenticated request, so role changes apply immediately.
- The server shuts down gracefully on `SIGINT` or `SIGTERM` (15 seconds).

### Limits and timeouts

| Setting | Value |
|---|---|
| Login rate limit | 20 per minute per IP |
| Upload URL rate limit | 30 per minute per IP |
| JSON body | 1 MB |
| Screenshot | 5 MB, JPG or PNG |
| Upload URL lifetime | 5 minutes |
| View URL lifetime | 60 seconds |
| DB pool | 2 to 15 connections |
| Read / write / idle timeout | 30s / 60s / 120s |

---

## API reference

Base URL: your API origin. All bodies are JSON. Field names are `snake_case`.

Authenticated requests send:

```
Authorization: Bearer <session token>
```

### Endpoints

| Method | Path | Access | Success |
|---|---|---|---|
| GET | `/healthz` | Public | 200 |
| POST | `/auth/login` | Public | 200 |
| GET | `/auth/me` | Signed in | 200 |
| POST | `/auth/logout` | Signed in | 204 |
| GET | `/events/current` | Public | 200 |
| PATCH | `/events/{id}` | Admin | 200 |
| PATCH | `/events/{id}/registration` | Admin | 200 |
| POST | `/payments/upload-url` | Signed in | 200 |
| GET | `/payments/{registrationId}/view-url` | Admin | 200 |
| POST | `/registrations` | Student, admin | 201 |
| GET | `/registrations/me` | Signed in | 200 |
| GET | `/registrations` | Admin | 200 |
| GET | `/registrations/{id}` | Admin | 200 |
| PATCH | `/registrations/{id}/approve` | Admin | 200 |
| PATCH | `/registrations/{id}/reject` | Admin | 200 |
| DELETE | `/registrations/{id}` | Admin | 204 |
| POST | `/registrations/bulk-approve` | Admin | 200 |
| GET | `/qr/me` | Signed in | 200 |
| POST | `/scan` | Volunteer, admin | 200 |
| GET | `/scan/stats` | Volunteer, admin | 200 |
| GET | `/admin/stats` | Admin | 200 |
| GET | `/admin/export` | Admin | 200 (CSV) |
| GET | `/admin/volunteers` | Admin | 200 |
| POST | `/admin/volunteers` | Admin | 201 |
| DELETE | `/admin/volunteers/{id}` | Admin | 204 |

### Examples

#### `POST /auth/login`

```json
{ "id_token": "<firebase id token>" }
```

```json
{
  "token": "<session jwt>",
  "user": { "id": "uuid", "email": "name@vitbhopal.ac.in", "name": "Name", "role": "student" }
}
```

#### `GET /events/current`

```json
{
  "id": "uuid",
  "name": "Xenith 2.0",
  "description": "A night of stand-up comedy...",
  "date": "2027-01-23T10:00:00+05:30",
  "venue": "Auditorium, AB-1",
  "price": 199,
  "registration_open": true,
  "payment_info": "Pay ₹199 via UPI to dsc@upi and upload the screenshot."
}
```

#### `PATCH /events/{id}`

Partial update. Only the keys you send change.

| Field | Rule |
|---|---|
| `name` | Required text, max 80 |
| `venue` | Required text, max 120 |
| `date` | RFC 3339 |
| `price` | Whole number, 0 to 1,000,000 |
| `description` | Max 1000, nullable |
| `payment_info` | Max 500, nullable |

#### `PATCH /events/{id}/registration`

```json
{ "registration_open": false }
```

#### `POST /payments/upload-url`

```json
{ "file_name": "pay.png", "content_type": "image/png", "size": 183245 }
```

```json
{ "upload_url": "https://...", "key": "payments/<event>/<user>/<random>.png", "expires_in": 300 }
```

#### `POST /registrations`

```json
{
  "name": "Riya Sharma",
  "reg_number": "23BCE10123",
  "phone": "9876543210",
  "stay_type": "HOSTELLER",
  "transaction_id": "123456789012",
  "payment_s3_key": "payments/<event>/<user>/<random>.png"
}
```

| Field | Server rule |
|---|---|
| `name` | 2 to 80 characters |
| `reg_number` | `^[0-9]{2}[A-Z]{2,4}[0-9]{4,6}$` after removing spaces and uppercasing |
| `phone` | 10 digits starting 6 to 9; `+91`, `91` or `0` prefix is removed |
| `stay_type` | `HOSTELLER` or `DAY_SCHOLAR` |
| `transaction_id` | 6 to 40 characters (the web form also requires alphanumeric) |
| `payment_s3_key` | Issued to this user, present in S3, JPG or PNG, 5 MB or less |

#### `GET /registrations`

| Query | Values | Default |
|---|---|---|
| `status` | `PENDING`, `APPROVED`, `REJECTED`, `ALL` | all |
| `search` | Matches name, email, reg number, phone, transaction ID | |
| `checked_in` | `true`, `false` | any |
| `page` | 1 or more | 1 |
| `page_size` | 1 to 100 | 20 |

```json
{ "items": [], "total": 0, "page": 1, "page_size": 20 }
```

#### `PATCH /registrations/{id}/reject`

```json
{ "reason": "Screenshot is unclear or cropped." }
```

The reason is required, with a maximum of 300 characters.

#### `POST /registrations/bulk-approve`

```json
{ "approved": 42 }
```

#### `GET /qr/me`

```json
{ "qr_token": "<token>", "image": "data:image/png;base64,..." }
```

#### `POST /scan`

```json
{ "qr_token": "<token>" }
```

```json
{ "registration": { }, "checked_in_at": "2027-01-23T04:35:00Z" }
```

#### `GET /scan/stats`

```json
{ "checked_in": 120, "approved": 540 }
```

#### `GET /admin/stats`

```json
{ "total": 600, "pending": 40, "approved": 540, "rejected": 20, "checked_in": 120 }
```

#### `GET /admin/export?status=APPROVED`

CSV columns:

```
id,name,email,reg_number,phone,stay_type,transaction_id,status,checked_in,checked_in_at,created_at
```

#### `POST /admin/volunteers`

```json
{ "email": "name@vitbhopal.ac.in", "role": "volunteer" }
```

`role` is `volunteer` or `admin`. A volunteer can be promoted to admin this way.

### Errors

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please fix the highlighted fields.",
    "details": { "phone": "Enter a 10-digit mobile number." }
  }
}
```

| Code | Typical status | Meaning |
|---|---|---|
| `UNAUTHORIZED` | 401 | Missing or expired session |
| `FORBIDDEN` | 403 | Role not allowed |
| `NOT_FOUND` | 404, 405 | Missing resource or wrong method |
| `VALIDATION_ERROR` | 400 | Invalid input |
| `INVALID_DOMAIN` | 400, 403 | Not a college email |
| `REGISTRATION_CLOSED` | 403 | Registration is off |
| `ALREADY_REGISTERED` | 409 | Duplicate user or registration number |
| `NOT_APPROVED` | 403, 409 | Ticket not valid yet |
| `INVALID_QR` | 404 | Unknown ticket |
| `ALREADY_CHECKED_IN` | 409 | Ticket already used |
| `INVALID_STATE` | 409 | Action not allowed now |
| `UNKNOWN_ERROR` | 500, 503 | Server or database failure |

The frontend also uses `NETWORK_ERROR` and `UPLOAD_FAILED`. Rate-limited requests return HTTP 429.

---

## Database

```mermaid
erDiagram
    USERS ||--o{ REGISTRATIONS : makes
    EVENTS ||--o{ REGISTRATIONS : receives
    USERS ||--o{ UPLOADS : owns
    USERS {
        uuid id PK
        text email UK
        text name
        text role
        text photo_url
        text firebase_uid UK
        timestamptz created_at
    }
    EVENTS {
        uuid id PK
        text name
        text description
        timestamptz date
        text venue
        int price
        boolean registration_open
        text payment_info
    }
    UPLOADS {
        text key PK
        uuid user_id FK
        text content_type
        bigint size
        timestamptz created_at
    }
    REGISTRATIONS {
        uuid id PK
        uuid user_id FK
        uuid event_id FK
        text name
        text email
        text reg_number
        text phone
        text stay_type
        text transaction_id
        text payment_s3_key UK
        text status
        text reject_reason
        text qr_token UK
        boolean checked_in
        timestamptz checked_in_at
    }
```

### Integrity rules
- One registration per user per event.
- One active (not rejected) registration per registration number per event.
- A screenshot key can be used by only one registration.
- QR tokens are unique.

### Migrations

| File | Change |
|---|---|
| `001_init.sql` | Tables, indexes, seed event |
| `002_stay_type_txn.sql` | Adds `stay_type` and `transaction_id` |
| `003_drop_year_branch.sql` | Removes `year` and `branch` |

Migrations are embedded in the binary, applied once each in name order under an advisory lock. To add one, create `004_description.sql`. Never edit an applied migration.

The API treats the oldest event row as the current event.

---

## Security

| Area | Measure |
|---|---|
| Identity | RS256 verification against Google certificates; checks audience, issuer, expiry, provider and verified email |
| Domain | Enforced by the API at login |
| Sessions | HS256 JWT signed with `JWT_SECRET` |
| Authorisation | Role checked server-side from the database |
| Files | Private bucket, presigned URLs, ownership check, `HEAD` validation |
| Check-in | A single atomic `UPDATE ... WHERE checked_in = false` |
| QR tokens | Random, never included in registration responses |
| Exports | Formula-injection escaping on name and transaction ID |
| SQL | Parameterised queries, escaped `LIKE` input |
| Redirects | Only same-site `next` paths |

**Good to know**
- The upload URL does not sign content type or length. Both are checked when the registration is submitted.
- Logout discards the token on the client. Rotating `JWT_SECRET` signs everyone out.
- The session token is stored in `localStorage`, so avoid adding untrusted scripts.
- Removing a bootstrap admin lasts only until the next restart or sign-in unless you also remove the email from `BOOTSTRAP_ADMIN_EMAILS`.
- Never commit `.env` or `.env.local`.

---

## Design system

**"Neon Late Show"**: a comedy club after dark. Full rules are in [`frontend/DESIGN.md`](frontend/DESIGN.md), product context in [`frontend/PRODUCT.md`](frontend/PRODUCT.md).

> **Important:** `paper` is the **dark background** and `ink` is the **light text**.

| Token | Hex | Use |
|---|---|---|
| `paper` | `#0f0a12` | Page background |
| `surface` | `#170f1c` | Cards, inputs |
| `ink` | `#f7efe4` | Primary text |
| `muted` | `#a796ab` | Secondary text |
| `neon` | `#ff3e9a` | The primary action |
| `spot` | `#ffc46b` | Highlights, pending |
| `success` | `#63f2c4` | Approved |
| `signal` | `#ff6b5a` | Errors, rejected |

| Font | Use |
|---|---|
| Big Shoulders | Display and neon lettering |
| Bricolage Grotesque | Body text |
| Geist Mono | IDs and codes |

Rules of thumb:
- One neon button per view.
- Status is shown by form as well as colour: solid, dashed, struck through.
- QR codes are always black on white.
- Presenter logos are used exactly as supplied.

---




```


### Frontend (Vercel)
1. Import the repository and set the root directory to `frontend`.
2. Add the `NEXT_PUBLIC_*` variables.
3. Set `NEXT_PUBLIC_USE_MOCK_API=false`.
4. Add the deployed domain to Firebase, S3 CORS and `ALLOWED_ORIGINS`.

---

## Event-day checklist

- [ ] Confirm date, time, venue and fee in the admin desk.
- [ ] Replace `public/payment/qrcode.png` with the verified payment QR and test it with a small payment.
- [ ] Make sure every price shown in the app matches.
- [ ] Add all volunteers in the Staff tab.
- [ ] Test the scanner on the actual phones, over HTTPS (cameras need a secure context).
- [ ] Scan one test ticket twice and confirm the second is denied.
- [ ] Export the approved list as an offline backup.
- [ ] Check rate limits against campus Wi-Fi, where many users may share one IP.
- [ ] Close registration when seats run out.

---

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Server exits at start | A required variable is missing. The log lists which. |
| `cannot reach database` | Check `DATABASE_URL`, `sslmode` and the security group. |
| Upload fails with status 0 | S3 CORS does not include your exact origin. |
| Upload fails with 403 | Wrong region, bucket or IAM policy. |
| Browser CORS error from API | Add the origin to `ALLOWED_ORIGINS`, with no trailing slash. |
| Google popup `unauthorized-domain` | Add the domain in Firebase Authentication settings. |
| Redirect loop to `/login` | Clear site cookies and local storage. |
| App shows sample data in production | `NEXT_PUBLIC_API_URL` is empty or mock mode is on. Rebuild after changing it. |
| Camera unavailable | Allow permission and use HTTPS or `localhost`. |

---


## Contributing

1. Create a branch: `git checkout -b feat/short-name`.
2. Run `pnpm lint` and `pnpm build` in `frontend/`.
3. Run `make vet` and `make build` in `backend/`.
4. Keep `types/index.ts`, the Go models and the mock backend in step.
5. Treat the UI kit's exports and props as a contract.

6. Open a pull request describing the change and how you tested it.

---



---

## License

No license file is included in this repository. Contact the DSC, VIT Bhopal maintainers before reusing the code or brand assets.

---

<p align="center">Built by DSC, the Data Science Club of VIT Bhopal.<br></p>