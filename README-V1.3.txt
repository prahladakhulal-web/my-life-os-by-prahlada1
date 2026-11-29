MY LIFE OS V1.3 — ALL HISTORY UPDATE

Replace these 3 files in the existing GitHub repository root:
  1. index.html
  2. app.js
  3. sw.js

Do not delete or replace your Firebase project, Authentication users, Firestore data,
manifest.webmanifest, icon-192.png, or icon-512.png.

V1.3 adds an All History page with:
- Phone received and product/phone sales in one timeline
- Record edits and cancellations recorded as audit events
- Search by customer, phone, model, item, and record ID
- Filters by activity type and date range
- Details showing before/after values for edits
- Legacy V1.2 repair/sale records included in history

Compatibility:
- Uses the existing Firebase project and existing Firestore path:
  users/{owner}/v1records
- Activity entries are stored in the same collection as kind="activity".
- No new Firestore collection or new Firebase project is required.
- Existing V1.2 records are not deleted or overwritten by the upgrade.

Important limitations:
- Actions made before V1.3 cannot be reconstructed if V1.2 did not retain an audit event.
  Existing records are shown as legacy history using their currently stored details.
- From V1.3 onward, new records, edits, and cancellations create audit entries.
- Future features such as repair-status updates and payments must also write activity
  entries to appear in All History.

After uploading and committing, wait for GitHub Pages deployment, then refresh the app.
If the old screen remains, close the app and reopen it or refresh the browser.
