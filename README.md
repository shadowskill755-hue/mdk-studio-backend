# MDK Studio Backend — Deployment Guide

This backend gives you real Google login and real saving (a Postgres database).
Follow these steps in order — each one needs the one before it.

## 1. Put this folder on GitHub
Render deploys from a GitHub repo. Create a new repo (e.g. `mdk-studio-backend`)
and push everything in this folder to it.

## 2. Create a Google OAuth login
1. Go to https://console.cloud.google.com/ and create a new project (any name).
2. Go to "APIs & Services" → "OAuth consent screen". Choose **External**, fill in
   the basic app info, and add your own Google account as a test user.
3. Go to "APIs & Services" → "Credentials" → "Create Credentials" → "OAuth client ID".
   - Application type: **Web application**
   - Authorized redirect URI: `https://YOUR-BACKEND-NAME.onrender.com/auth/google/callback`
     (you'll get the real `onrender.com` URL in step 3 — you can come back and edit
     this afterward, Google lets you update it any time)
4. Copy the **Client ID** and **Client Secret** — you'll need them in step 3.

## 3. Deploy on Render
1. Go to https://render.com → "New +" → "Blueprint".
2. Connect the GitHub repo from step 1. Render reads `render.yaml` and sets up
   both the database and the web service together.
3. When asked for environment variables, fill in:
   - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — from step 2
   - `BACKEND_URL` — the `onrender.com` URL Render gives your new service
   - `FRONTEND_URL` — your Vercel URL from step 5 (you can update this later)
   - `SESSION_SECRET` and `DATABASE_URL` are filled in automatically
4. Once deployed, go back to Google Cloud Console and make sure the redirect URI
   in step 2 exactly matches your real `BACKEND_URL` + `/auth/google/callback`.

## 4. Set up the database tables
1. In the Render dashboard, open your new Postgres database → "Connect" → copy
   the **External Connection String**.
2. From your own computer (or Render's Shell tab on the web service), run:
   ```
   psql "<paste connection string here>" -f db/schema.sql
   ```
   This creates the `users` and `projects` tables.

## 5. Deploy the frontend
1. Go to https://vercel.com/new and upload/import the `mdk-studio.html` file
   (Vercel can deploy a single static HTML file directly — drag-and-drop works).
2. Copy the live URL Vercel gives you (e.g. `https://mdk-studio.vercel.app`).
3. Open `mdk-studio.html`, find the line near the top of the `<script>` tag:
   ```js
   const API_BASE = "";
   ```
   Set it to your Render backend URL, e.g.:
   ```js
   const API_BASE = "https://mdk-studio-backend.onrender.com";
   ```
4. Re-upload the updated file to Vercel.
5. Go back to Render and set `FRONTEND_URL` to your real Vercel URL, then redeploy.

## 6. Test it
Visit your Vercel URL → tap "Sign in with Google" → approve → you should land
back in MDK Studio signed in. Tap "Save" — your code, interfaces, and function
configs are now in a real database instead of disappearing on refresh.

## Notes
- Free Render services "sleep" after inactivity and take ~30 seconds to wake up
  on the first request — that's normal, not a bug.
- Each creator currently has **one** saved project (one bot). Multiple bots per
  creator is a clean follow-up once this foundation is solid.
- Uploaded audio/image/video files are **not** saved by this backend yet — that's
  the next piece, since files need separate storage from the database.
