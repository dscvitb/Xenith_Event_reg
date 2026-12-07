# Xenith 2.0 – Frontend

Registration and entry site for **Xenith 2.0**, a stand-up comedy night presented by [DSC, the Data Science Club](https://dsc-vitb.vercel.app/) of VIT Bhopal.

A student signs in with their college Google account, registers, pays by UPI and uploads the screenshot. An organiser checks the payment and approves it, and the student gets a QR ticket. At the door a volunteer scans it, and each ticket works exactly once.

Built with Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4 and Motion. The Go API doesn't exist yet, so the app runs on an in-browser mock backend by default.

## Prerequisites

- Node.js 22.13 or newer
- pnpm 12.25.1

```bash
npm install -g pnpm@12.25.1
```

## Setup

```bash
cd frontend
cp .env.example .env.local
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

## Demo mode

With the default `.env.local`, everything runs in the browser: records are kept in localStorage and screenshots in IndexedDB. No backend or Firebase project is needed.

Sign in with **Continue with Google** and pick a demo account, or type any `@vitbhopal.ac.in` email:

| Account | Lands on |
| --- | --- |
| `student@vitbhopal.ac.in` | `/dashboard` |
| `volunteer@vitbhopal.ac.in` | `/scan` |
| `admin@vitbhopal.ac.in` | `/admin` |

On `/admin`, **Add sample registrations** loads 24 test students in every state so you can try the review flow. **Reset demo data** wipes it all. You can also run `window.__xenithResetMock()` in the browser console.

## Environment

All variables are documented in [`frontend/.env.example`](frontend/.env.example).

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | Base URL of the Go API. Leave empty to use the mock backend. |
| `NEXT_PUBLIC_USE_MOCK_API` | `true` forces the mock backend even when an API URL is set. |
| `NEXT_PUBLIC_COLLEGE_DOMAIN` | Only emails on this domain can sign in (default `vitbhopal.ac.in`). |
| `NEXT_PUBLIC_FIREBASE_*` | Firebase web app keys. When set, **Continue with Google** opens the real Google popup. |

To turn on real Google sign-in:
1. Fill in the four `NEXT_PUBLIC_FIREBASE_*` keys.
2. Enable the Google provider in the Firebase console.
3. Add the site's domain under *Authentication > Settings > Authorized domains*.

No code changes are needed.

## What's built

| Area | Route | Status |
| --- | --- | --- |
| Home page | `/` | Done |
| Sign in (Google + demo) | `/login` | Done |
| Admin desk: review payments, approve/reject, export CSV, event settings, open/close registration, staff | `/admin` | Done |
| Student registration and payment upload | `/register` | To do |
| Student dashboard and QR ticket | `/dashboard` | To do |
| Volunteer QR scanner | `/scan` | To do |

The API client, mock backend, auth, route guard, shared UI kit and hooks the remaining pages need are all in place (see below).

## Project structure

```
frontend/
  app/
    layout.tsx            # Root layout: fonts, navbar, toasts, Motion config
    page.tsx              # Home page
    login/page.tsx        # Sign in
    admin/page.tsx        # Admin desk
    globals.css           # Theme tokens and utilities (Tailwind 4 @theme)
  components/
    ui/ui.tsx             # Shared kit: Button, Card, Field, Input, Badge, Alert, Modal…
    ui/Toast.tsx          # toast.success / error / info / warning
    admin/                # Admin desk panels
    Navbar.tsx, Presenters.tsx, Stage.tsx, ProtectedRoute.tsx
  hooks/                  # useAuth, useApi, useEvent, useRegistration, useQrTicket
  lib/
    api.ts                # Typed client for every API endpoint
    mock-backend.ts       # In-browser fake of the Go API
    firebase.ts           # Google sign-in (real or demo)
    config.ts, errors.ts, utils.ts
  types/index.ts          # Shared types (snake_case, matching the Go API)
  proxy.ts                # Route guard (Next 16's replacement for middleware.ts)
  DESIGN.md               # Design system: read before building a page
  PRODUCT.md              # Product context, users and brand rules
```

## Building a page

- **Call the API through `api` in `lib/api.ts`.** Never call `fetch` directly. The same calls work against the mock and the real backend.
- **Wrap role-restricted pages** in `<ProtectedRoute roles={["student"]}>`.
- **Use the shared kit** in `components/ui/ui.tsx`. Its exports and props are a contract, so restyle it rather than changing its API.
- **Read [`frontend/DESIGN.md`](frontend/DESIGN.md) first.** Some colour token names were kept from an earlier theme and now mean the opposite: **`paper` is the dark background and `ink` is the light text.**
- **Keep the presenter logos as supplied.** They live in `public/logos/`; see `PRODUCT.md`.
- **Event details are placeholders.** The date, venue and fee aren't final yet, and admins can edit them on `/admin`.

## Scripts

Run these from `frontend/`:

| Command | Description |
| --- | --- |
| `pnpm dev` | Start the development server |
| `pnpm build` | Create a production build |
| `pnpm start` | Run the production build (run `pnpm build` first) |
| `pnpm lint` | Run ESLint |

## Team

| Who | Area |
| --- | --- |
| Nikhil | Foundation (API client, mock backend, auth, UI kit), home, login, design system, admin desk |
| Shresth | Student journey: register, dashboard, QR ticket |
| Aarush | Admin and volunteer scanner |
