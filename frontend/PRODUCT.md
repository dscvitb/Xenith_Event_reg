# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Students (primary):** VIT Bhopal students, mostly on their phones, deciding whether to buy a ticket to a stand-up comedy night, then registering, paying by UPI, uploading the payment screenshot and later showing a QR ticket at the door. Expected volume: 600+ registrations.
- **Admins:** DSC organisers who review each payment screenshot and approve or reject the registration, manage the event details, open/close registration, add volunteers and export the attendee list as CSV.
- **Volunteers:** club members at the venue entrance scanning QR tickets on their phones, often in a queue, in a dim or crowded entrance.

## Product Purpose

Xenith 2.0 is a stand-up comedy event run by DSC, the Data Science Club of VIT Bhopal (https://dsc-vitb.vercel.app/). This site sells and checks the entry: a student signs in with their college Google account, registers, uploads proof of payment, gets approved by an admin and receives a QR ticket; at the door a volunteer scans it and the ticket works exactly once. Success is a full, smoothly admitted audience with no duplicate or fake entries.

## Positioning

It is the one official way into the show: a ticket that is only issued after a human checked the payment, and that can never be used twice. The home page has to make a comedy night feel worth going to, not read like an admin form.

## Operating Context

- Payment happens outside the site (UPI); the site only collects the screenshot (JPG/PNG, max 5 MB) stored privately in S3.
- Sign-in is restricted to the college Google domain (`vitbhopal.ac.in`). Roles: student, volunteer, admin; volunteer and admin emails are added by an admin.
- Registration statuses: PENDING, APPROVED, REJECTED. Check-in is an atomic one-time update.
- Volunteers scan with phone cameras at the entrance; the scanner must be readable at arm's length and fast.
- Built by a three-person student team (Nikhil: foundation/auth/home, Shresth: student journey, Aarush: admin and scanner) against a Go API that does not exist yet; the frontend runs on an in-browser mock until then.

## Capabilities and Constraints

- Next.js 16 (App Router, Cache Components on), React 19, TypeScript, Tailwind CSS 4, pnpm. Hosted on Vercel.
- Shared contracts other pages depend on: `lib/api.ts`, `types/index.ts`, `hooks/*`, `components/ui/*`. Redesigns change their look, never their exported API.
- Event facts are **not final**: date, venue, fee and lineup are placeholders (currently 23 Jan 2027, Auditorium AB-1, ₹199) and are editable by admins. No performer names are confirmed.
- Firebase is not wired yet; the login page runs in demo mode with demo accounts.

## Brand Commitments

- Name: **Xenith 2.0**, presented by DSC, the Data Science Club of VIT Bhopal.
- Logos (binding, use as supplied, never redrawn or recoloured):
  - DSC logo: `public/logos/dsc-logo.png` (blue line-art "DSC" monogram with "Data Science Club", 92x92 px, from https://dsc-vitb.vercel.app/DSClogo.png). Small source: show it at or below ~48px.
  - VIT Bhopal logo: `public/logos/vit-bhopal-logo.png` (navy seal + "VIT BHOPAL" lockup, 4000x1580) and `public/logos/vit-bhopal-logo-white.png` (white version for dark grounds), from https://vitbhopal.ac.in/logos/.
- Both logos appear together as the event's presenters; the Xenith 2.0 name stays the event's own wordmark.

## Evidence on Hand

- No performer lineup, photos, past-show footage, testimonials or attendance numbers exist yet. Do not fabricate comedians, quotes, ratings, "sold out" claims or headcounts; any illustrative lineup must be clearly labelled as placeholder.

## Product Principles

1. The ticket is the product: every screen moves a student one step closer to a valid QR ticket, and states clearly where they are.
2. Trust is human-checked: always be explicit that payment is verified by an organiser and how long that may take.
3. Works at the door: anything a volunteer or a ticket-holder touches at the venue must work one-handed, on a phone, in bad light.
4. Never invent: placeholders are labelled until organisers supply the real facts.

## Accessibility & Inclusion

Mobile-first; WCAG AA contrast and visible focus throughout, since students and volunteers use a wide range of phones and lighting conditions.
