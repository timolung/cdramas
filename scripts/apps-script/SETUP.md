# Google Sheets + Apps Script setup

One-time setup. After this, the owner's watchlist in a Google Sheet
is the source of truth for the cdramas site, and the site can write
back `watched` flips + resume positions + subtitle offsets.

## 1. Create the spreadsheet

1. Go to [Google Sheets](https://sheets.new) and create a new sheet.
2. Name it something like `cdramas-sync` (name doesn't matter).
3. You'll see one tab called `Sheet1`. Rename it to **`watchlist`**.

## 2. Add header row + example rows

In **`watchlist`** (row 1):

| A | B | C | D | E | F | G |
|---|---|---|---|---|---|---|
| url | state | slug | processed_at | subtitle_offset | episodes_json | updated_at |

Column names matter — the Apps Script and the sync pipeline read them
by name.

In row 2 and onward, paste YouTube URLs (video or playlist) into
column `A` as you find things to watch. Leave the other columns blank;
the pipeline populates `slug` + `processed_at` on its next run, the UI
writes to `state` / `episodes_json` / `subtitle_offset`, and the
backend stamps `updated_at` on every write.

To mark a drama watched, set its `state` column to `watched`. The next
daily sync run will remove it from the site's committed catalog.

## 3. Bind Apps Script and paste the code

1. From the spreadsheet: **Extensions → Apps Script**.
2. Delete whatever's in the `Code.gs` scaffold.
3. Paste the entire contents of
   [`Code.gs`](./Code.gs) from this repo.
4. **File → Save** (or ⌘S / Ctrl+S).

## 4. Store your password hash as a script property

1. In the Apps Script editor, click the ⚙️ **Project Settings** icon.
2. Scroll to **Script properties**.
3. Click **Add script property**.
4. Property: `WRITE_PWD_HASH`
5. Value: the SHA-256 hex of your chosen write password. Compute it
   locally — never paste the raw password into the repo, chat, or any
   shared log:
   ```bash
   python3 -c "import hashlib,sys; print(hashlib.sha256(sys.stdin.read().rstrip().encode()).hexdigest())" <<< "your-password"
   ```
6. **Save**.

## 5. Deploy as a web app

1. In Apps Script, click **Deploy → New deployment**.
2. **Select type** (gear icon) → **Web app**.
3. Config:
   - **Description:** `cdramas v1` (anything)
   - **Execute as:** `Me (<your email>)`
   - **Who has access:** `Anyone`
4. Click **Deploy**.
5. First time only: Google will prompt for authorization. Allow it.
6. Copy the **Web app URL** — something like
   `https://script.google.com/macros/s/AKf.../exec`.

## 6. Give the URL to the site + the sync pipeline

Local dev — create `.env.local` in the repo root (git-ignored):

```
VITE_SHEETS_URL=https://script.google.com/macros/s/AKf.../exec
```

GitHub Actions — in the repo's **Settings → Secrets and variables →
Actions**, add:

- `VITE_SHEETS_URL` — same URL as above
- `YOUTUBE_API_KEY` — a YouTube Data API v3 key (create one in
  [Google Cloud Console](https://console.cloud.google.com/apis/credentials))
- `SHEETS_PASSWORD` — the raw password you hashed in step 4

## 7. Verify

Open the deployment URL with `?action=watchlist`:

```
https://script.google.com/macros/s/AKf.../exec?action=watchlist
```

Expect raw JSON like `{"ok":true,"data":{...}}`. If so, the backend
is reachable and the sheet schema is readable.

Any other response — HTML login page, 404, redirect — means the
deployment isn't set to "Anyone" access, or the tab name is mistyped.
Fix and redeploy (New version in **Manage deployments**).

Writes get tested from the app once you load the site and mark
something watched; don't try to POST manually (needs the password in
the body).

## Rotating the deployment

If you edit `Code.gs`, click **Deploy → Manage deployments → ✏️ Edit**
and pick **New version** from the version dropdown. The URL stays
the same; code updates propagate immediately.
