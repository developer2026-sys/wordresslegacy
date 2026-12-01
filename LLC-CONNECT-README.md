# README: Funeral Home Locator + Formspree Forms

**Site:** www.lastinglegacycleaners.com (repo `wordresslegacy`, hosted on Vercel)
**Time needed:** about 15 minutes

## What this update does
- Adds a **ZIP code funeral home locator** (homepage, Our Work, a band near the bottom of other pages, and a popup).
- Adds a **Call 317-970-3904** bar at the top of every page and a sticky call bar at the bottom.
- Fixes the **Memorial Service Request form**. It was posting to WordPress `admin-ajax.php`, which returns 403 on Vercel, so submissions were lost. It now posts to **Formspree**.
- Adds a **Request a Call Back** form, which also posts to Formspree.
- Fixes 3 typos: "Search for a Provider here", "Memorial Refinish", and a stray quotation mark in the SMS consent text.

No other page text was changed.

---

## Step 1: Add the files
Copy everything in this folder into the **repo root** (paths match the repo), or run `git apply llc-connect.patch`.

| File | Purpose |
|---|---|
| `api/llc-funeral-homes.js` | **New.** Vercel serverless function that calls Google |
| `llc/llc-connect.js` and `llc/llc-connect.css` | **New.** Locator, forms, call buttons |
| `vercel.json` | **Edited.** Adds a rule so `/api/llc-funeral-homes` is not sent to the backend |
| `*/index.html` (18 pages) | **Edited.** CSS/JS includes, locator spots, form wiring, typo fixes |
| `tools/apply-llc-connect.mjs` | Re-applies all HTML edits after any future WordPress export |

**Important:** keep the `api/` folder at the repo root. Vercel only creates the function if it lives there.

---

## Step 2: Google API setup (required for the locator)
The locator now uses only **Places API (New) Text Search**. It no longer uses the Geocoding API (that call was being denied with `REQUEST_DENIED`, which is why ZIP search never worked).

Do these in [Google Cloud Console](https://console.cloud.google.com/) for the project that owns the key:

1. **Billing is enabled** on the project. Google refuses Places calls without it.
2. **Enable Places API (New):** APIs & Services > Library > **Places API (New)**. Make sure it says "(New)". The old "Places API" will **not** work.
3. **Key restrictions:** APIs & Services > Credentials > your key:
   - **Application restrictions: None.** Do **not** use HTTP referrers, because the key is called from the server and sends no referrer. Do not use IP addresses either, because Vercel IPs change.
   - **API restrictions:** allow **Places API (New)**.
4. **The key in Vercel:** Project `wordresslegacy` > Settings > Environment Variables. The route reads, in order:
   - **`GOOGLE_PLACES_API_KEY`** (preferred name for a new key)
   - **`GOOGLE_MAPS_API_KEY`** (already set on the project)
   Environments: **Production** (plus Preview if you test there).
5. **Redeploy after adding or changing a variable.** Vercel only applies environment variables to deployments made **after** they're added.

The key stays on the server. It never appears in the website's code.

Optional variables: `LLC_RESULTS_LIMIT` (default `15`, max `20`) and `LLC_MAX_DISTANCE_MI` (default `60`).

---

## Step 3: Commit, push, and deploy
Commit and push to `main`. Vercel deploys automatically.

---

## Step 4: Test the Google locator
Open this in a browser:
```
https://www.lastinglegacycleaners.com/api/llc-funeral-homes?zip=46038
```
Working looks like `{"ok":true,"zip":"46038","location":{...},"count":15,"results":[{"name":"...","kind":"funeral_home","phone":"...","distanceMiles":1.2}...]}`. Results are funeral homes and cemeteries, nearest first.

| If you see | It means | Fix |
|---|---|---|
| `"code":"no_key"` | No key env variable is live | Add `GOOGLE_PLACES_API_KEY`, then **redeploy** |
| `"code":"google_denied"` | Google refused the key | Enable **Places API (New)**, turn on billing, remove referrer restrictions (Step 2). Vercel > Logs shows Google's exact reason (search `llc-funeral-homes`) |
| `"code":"rate_limited"` | Google quota hit | Raise the Places API (New) quota in Google Cloud |
| A 404 page, or an HTML or backend response | The function wasn't deployed, or the request went to the backend | Confirm `api/llc-funeral-homes.js` is at the repo root and `vercel.json` has the `/api/llc-funeral-homes` rewrite first |

Then test on the homepage: enter `46038` in the locator, confirm funeral home and cemetery cards appear, and click **Send an Inquiry** on one. The form opens with that place filled in.

---

## Step 5: Test both forms
The site owner is handling the Formspree settings (notification email, reCAPTCHA, domain). **Test after the owner confirms those are done.**

The endpoint is already in the code: `https://formspree.io/f/mdeanrnv`. It appears in the form `action` on the homepage and in `llc/llc-connect.js` (`formspree:`).

1. Open the homepage in Chrome with DevTools > **Network** open.
2. **Memorial Service Request form** (bottom of the homepage, or the **Contact Us** menu link):
   - Fill it out and click Submit.
   - ✅ You should see a `POST` to `formspree.io/f/mdeanrnv` with status **200** and the green "Your submission was successful." message.
   - ❌ There must be **no** request to `admin-ajax.php`.
3. **Request a Call Back form:**
   - Search a ZIP, then click **Send an Inquiry** on a result.
   - Submit the form. ✅ Expect the same 200 and a "Thank You" screen.
4. Confirm both submissions appear in the Formspree dashboard and arrive by email.

| If you see | Fix |
|---|---|
| A Formspree error that mentions reCAPTCHA | reCAPTCHA must be **off** in the Formspree form settings (owner) |
| `POST` to `admin-ajax.php` / 403 | The new `index.html` isn't deployed, or the browser cached the old page. Hard refresh and confirm the form tag has `data-llc-formspree="service-request"` |
| Submissions blocked by domain | The Formspree "Restrict to Domain" setting must be `lastinglegacycleaners.com` |

Fields Formspree receives:
- **Service request:** `name, email, phone, service, memorial_name, message, sms_consent, terms_agreed`
- **Call back:** `form_type, name, phone, email, zip, best_time_to_call, funeral_home, funeral_home_phone, funeral_home_address, place_type, place_id, place_maps_url, message, sms_consent, terms_agreed, source, page_url`
- **Send an Inquiry (locator result):** posts JSON to `/api/inquiries` (the portal API) first. A backup copy then goes to Formspree every time, with subject `Website inquiry: {first} {last} for {place}` and fields `form_type, saved_in_portal (yes/no), portal_inquiry_id, portal_status, first_name, last_name, email, phone, name_on_memorial, message, place_name, place_id, place_address, place_phone, place_type, place_maps_url, consent, source, page_url`. If the portal returns 404 (not deployed), the family still sees the thank-you once the Formspree copy is sent.

---

## Rules for future edits
- **Don't rename** the form field names or remove `data-llc-formspree="service-request"` from the homepage form.
- If the site is **re-exported from WordPress**, run `node tools/apply-llc-connect.mjs` from the repo root before pushing. It re-adds everything and is safe to run twice.
- If you edit `llc-connect.js` or `.css`, bump the `?v=` version (now `1.2.0`) in the page includes so browsers load the new version. The script does it: change `VERSION` at the top and run it.
- The bottom call bar hides the small third-party "Call Now Button" to avoid overlap. To keep that button, delete the CSS line marked `our dock replaces the small Call Now Button` in `llc-connect.css`.
