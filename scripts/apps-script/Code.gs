// Backend for the cdramas site. Bound to a Google Sheet with one tab:
// `watchlist`.
//
// Public reads:
//   GET  <url>?action=watchlist
//
// Password-gated writes (password hashed server-side):
//   POST <url>  body: { action, password, data }
//     action: "watchlist"
//     data:   single row object OR array of row objects (bulk upsert)
//
// Row shape: { slug, url?, state?, subtitle_offset?, episodes_json?, ... }
// Rows are keyed by `slug` once stamped by the pipeline; before that, by
// `url`.
//
// Apps Script cannot set custom HTTP status codes — all responses are
// HTTP 200 and the body carries success or error. Check body.ok.

const SHEET_WATCHLIST = "watchlist";

const PROP_PASSWORD_HASH = "WRITE_PWD_HASH";
const PROP_FAIL_COUNT = "FAIL_COUNT";
const PROP_LOCKOUT_UNTIL = "LOCKOUT_UNTIL";
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_FAILS = 5;

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || "";
  try {
    if (action === "watchlist") return jsonOk_(readSheet_(SHEET_WATCHLIST));
    return jsonErr_("unknown action");
  } catch (err) {
    return jsonErr_(String(err && err.message ? err.message : err));
  }
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
  } catch (err) {
    return jsonErr_("bad json");
  }

  const lockout = Number(
    PropertiesService.getScriptProperties().getProperty(PROP_LOCKOUT_UNTIL) || 0,
  );
  if (lockout > Date.now()) {
    return jsonErr_("locked out", "locked");
  }

  if (!checkPassword_(body.password)) {
    recordFail_();
    return jsonErr_("unauthorized", "unauthorized");
  }
  resetFails_();

  const action = (body.action || "").trim();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return jsonErr_("busy", "busy");
  }
  try {
    if (action === "watchlist") {
      const rows = Array.isArray(body.data) ? body.data : [body.data];
      upsertRows_(SHEET_WATCHLIST, rows);
      return jsonOk_({ written: rows.length });
    }
    return jsonErr_("unknown action");
  } catch (err) {
    return jsonErr_(String(err && err.message ? err.message : err));
  } finally {
    lock.releaseLock();
  }
}

function checkPassword_(password) {
  if (!password) return false;
  const expected = PropertiesService.getScriptProperties().getProperty(
    PROP_PASSWORD_HASH,
  );
  if (!expected) return false;
  const actual = sha256Hex_(password);
  return constantTimeEquals_(actual, expected);
}

function recordFail_() {
  const props = PropertiesService.getScriptProperties();
  const count = Number(props.getProperty(PROP_FAIL_COUNT) || 0) + 1;
  if (count >= RATE_MAX_FAILS) {
    props.setProperty(PROP_LOCKOUT_UNTIL, String(Date.now() + RATE_WINDOW_MS));
    props.setProperty(PROP_FAIL_COUNT, "0");
  } else {
    props.setProperty(PROP_FAIL_COUNT, String(count));
  }
}

function resetFails_() {
  const props = PropertiesService.getScriptProperties();
  const stored = props.getProperties();
  if (stored[PROP_FAIL_COUNT] !== undefined) props.deleteProperty(PROP_FAIL_COUNT);
  if (stored[PROP_LOCKOUT_UNTIL] !== undefined) props.deleteProperty(PROP_LOCKOUT_UNTIL);
}

function sha256Hex_(s) {
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    s,
    Utilities.Charset.UTF_8,
  );
  return bytes
    .map(function (b) {
      return ("0" + (b & 0xff).toString(16)).slice(-2);
    })
    .join("");
}

function constantTimeEquals_(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function readSheet_(name) {
  const sheet = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sheet) throw new Error("missing sheet: " + name);
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return {};
  const headers = values[0];
  const slugIdx = headers.indexOf("slug");
  const urlIdx = headers.indexOf("url");
  if (slugIdx === -1 && urlIdx === -1) {
    throw new Error(name + " sheet missing slug and url columns");
  }
  const out = {};
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const key = (slugIdx !== -1 && row[slugIdx]) || (urlIdx !== -1 && row[urlIdx]);
    if (!key) continue;
    const obj = {};
    for (let j = 0; j < headers.length; j++) obj[headers[j]] = row[j];
    out[key] = obj;
  }
  return out;
}

function upsertRows_(name, rows) {
  const sheet = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sheet) throw new Error("missing sheet: " + name);
  const values = sheet.getDataRange().getValues();
  if (values.length < 1) throw new Error(name + " sheet has no header row");
  const headers = values[0];
  const slugIdx = headers.indexOf("slug");
  const urlIdx = headers.indexOf("url");
  const updatedAtIdx = headers.indexOf("updated_at");
  if (slugIdx === -1 && urlIdx === -1) {
    throw new Error(name + " sheet missing slug and url columns");
  }

  // Index existing rows by both slug and url so UI writes (slug-keyed)
  // and first-time pipeline stamps (url-keyed) both resolve correctly.
  const slugToRow = {};
  const urlToRow = {};
  for (let i = 1; i < values.length; i++) {
    if (slugIdx !== -1) {
      const s = values[i][slugIdx];
      if (s) slugToRow[s] = i + 1;
    }
    if (urlIdx !== -1) {
      const u = values[i][urlIdx];
      if (u) urlToRow[u] = i + 1;
    }
  }

  const now = new Date().toISOString();
  for (const row of rows) {
    if (!row) continue;
    const rowIndex =
      (row.slug && slugToRow[row.slug]) ||
      (row.url && urlToRow[row.url]) ||
      null;
    if (!rowIndex) continue; // writes don't create new rows; owner adds via sheet directly
    for (const header of headers) {
      if (row[header] === undefined) continue;
      const col = headers.indexOf(header) + 1;
      sheet.getRange(rowIndex, col).setValue(row[header]);
    }
    if (updatedAtIdx !== -1) {
      sheet.getRange(rowIndex, updatedAtIdx + 1).setValue(now);
    }
    // Keep slug index fresh for subsequent rows in the same batch.
    if (row.slug && slugIdx !== -1) slugToRow[row.slug] = rowIndex;
  }
}

function jsonOk_(data) {
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true, data: data }))
    .setMimeType(ContentService.MimeType.JSON);
}

function jsonErr_(error, code) {
  const body = { ok: false, error: error };
  if (code) body.code = code;
  return ContentService
    .createTextOutput(JSON.stringify(body))
    .setMimeType(ContentService.MimeType.JSON);
}
