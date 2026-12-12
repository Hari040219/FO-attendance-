# FO Attendance (Next.js + Google Sheets + Google Drive)

FO opens the QR link -> picks name + PIN -> takes selfie -> phone sends GPS ->
server checks they are within the office radius -> logs a row in Google Sheets and saves the selfie to Google Drive.

## 1. Google Sheet
Create a Sheet with a tab named `FOs`: row 1 = `Name`, `PIN`; one FO per row below.
Copy the Sheet ID from the URL (`docs.google.com/spreadsheets/d/<SHEET_ID>/edit`).
The `Attendance` tab and the Drive selfie folder are created automatically.

## 2. Google Cloud credentials (one-time, ~10 min)
1. https://console.cloud.google.com -> create a project.
2. APIs & Services -> Library -> enable **Google Sheets API** and **Google Drive API**.
3. APIs & Services -> OAuth consent screen -> User type **External** -> fill app name + your email.
   Add yourself as a test user, then click **Publish app** (set to "In production").
   (If you leave it in "Testing", the refresh token expires after 7 days. Publishing is fine for personal use;
   you'll just see the "unverified app" warning once for yourself.)
4. Credentials -> Create credentials -> OAuth client ID -> type **Web application**.
   Add authorized redirect URI: `https://developers.google.com/oauthplayground`
   Copy the **Client ID** and **Client secret**.

## 3. Get the refresh token
1. Open https://developers.google.com/oauthplayground
2. Click the gear icon (top right) -> tick **Use your own OAuth credentials** -> paste Client ID + secret.
3. In the left box, paste these two scopes (one per line) and click Authorize APIs:
   - `https://www.googleapis.com/auth/spreadsheets`
   - `https://www.googleapis.com/auth/drive.file`
4. Sign in with the Google account that owns the Sheet -> Advanced -> Go to app (unsafe) -> Allow.
5. Click **Exchange authorization code for tokens** and copy the **Refresh token**.

## 4. Run locally
```
npm install
cp .env.example .env.local     # fill in all values, set your office OFFICE_LAT / OFFICE_LNG
npm run dev
```
Geolocation needs HTTPS on phones, so test the real flow after deploying (localhost works only on the same computer).

## 5. Deploy to Vercel
1. Push this folder to a GitHub repo, then import it on https://vercel.com (free plan is fine).
2. Settings -> Environment Variables: add every key from `.env.example`.
3. Deploy. Turn the Vercel URL into a QR code (any free QR generator) and print it.

## Tuning
- `MAX_DISTANCE_M` (default 10) and `MAX_ACCURACY_M` (default 30) are env vars. If honest FOs get rejected indoors, raise the distance to 20-30.
- To change FO names or PINs, just edit the `FOs` tab. No redeploy needed.
