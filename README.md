# Xenith 2.0 – Frontend

Frontend for the DSC club event, built with Next.js 16, React 19, TypeScript and Tailwind CSS 4.

## Prerequisites

- Node.js 22.13 or newer
- pnpm 12.25.1

```bash
npm install -g pnpm@12.25.1
```

## Setup

Clone the repository, open the frontend project folder (the one containing `package.json`), then run:

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Start the development server |
| `pnpm build` | Create a production build |
| `pnpm start` | Run the production build (run `pnpm build` first) |
| `pnpm lint` | Run ESLint |

## Project Structure

```
app/
  layout.tsx    # Root layout, fonts and metadata
  page.tsx      # Home page
  globals.css   # Global styles and Tailwind theme
public/         # Static assets
next.config.ts  # Next.js configuration
```