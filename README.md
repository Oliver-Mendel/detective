# Mystery Desk

A cross-platform **Progressive Web App (PWA)** for phones and computers that supports a **2-player cooperative crew** (`player_a`, `player_b`) and **1 administrator / Game Master** (`admin`).

- **Story-agnostic**: Ships with zero pre-written story, emails, or puzzle content.
- **PIN-only login**: Each role signs in with its own PIN (hashed with `scrypt`, stored in Postgres, authenticated via signed HttpOnly cookie).
- **Asymmetric clues + sharing**: Target emails and 3D artifacts to Player A, Player B, or Both. Players can share threads and artifacts with their partner at any time.
- **D&D-style live replies**: Players reply freely or compose new messages; they arrive in the Admin's live **Incoming** queue for in-character replies.
- **Email Draft Editor**: Save drafts to send later, attach files, and deliver with one click.
- **3D Artifact Uploader & Hotspot Placer**: Upload `.glb` / `.gltf` models to Supabase Storage, click on the 3D preview to place optional clue pins (including UV-only pins), and mail them as `In Transit` or `Delivered`.

---

## Cloud Setup (Supabase)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run the contents of `supabase/migrations/0001_init.sql`.
3. Open **Storage** and create a **Public** bucket named `mystery-assets` (so `.glb`/`.gltf` files and attachments load on players' phones).
4. Copy `.env.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` (from *Project Settings → API*)
   - `SESSION_SECRET` (any random string of 16+ characters)
   - `INIT_PIN_PLAYER_A`, `INIT_PIN_PLAYER_B`, `INIT_PIN_ADMIN` (initial PINs for first boot; you can rotate them later in **Admin → Settings**).

## Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` on your computer (and use your LAN IP or deploy to Vercel to test on phones).

## Deploy to Vercel

1. Push this repo to GitHub.
2. Import it into [Vercel](https://vercel.com).
3. Add the environment variables from `.env.example` in Vercel Project Settings.
4. Deploy and share the HTTPS URL with your 2-player crew—they can install it to their phone home screen via **Share → Add to Home Screen** (iOS) or **Install App** (Android).

## Verification Commands

```bash
npm run typecheck
npm run test
npm run build
```
