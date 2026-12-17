MY LIFE OS V1.8 — CUSTOMER MANAGEMENT

Base:
- Built incrementally on the supplied V1.7.4 files.
- Keeps the existing Firebase project, owner, and users/{owner}/v1records collection.
- Does not migrate, delete, or rewrite existing records.

New in V1.8:
- Customer list derived from existing repair and sales records.
- Customer profile with linked repair and sales record history.
- Customer search by name, phone, and record details.
- Records with the same normalized phone number are grouped as one customer.
- Records without a usable phone number are grouped by normalized name (temporary fallback; names can collide).
- Sales form now accepts an optional customer phone number, enabling future sales to link with repair history.
- Existing repair customer phone numbers remain unchanged.
- Customer list and profile update from the existing live Firebase record listener.

Compatibility and safeguards:
- Existing record IDs and record schema are preserved; V1.8 only adds an optional `phone` field to new/edited sales records.
- Existing repair, sales, All History, Recycle Bin, cancellation, restore, and audit workflows are retained.
- Customer totals are calculated from non-cancelled sales records. No balance/credit ledger is claimed or calculated.
- Customer grouping is a view over existing records; no separate customer collection is created in this phase.
- No Firebase records are bulk-modified.

Deployment:
1. Back up the current repository before replacing files.
2. Replace index.html, app.js, and sw.js with the V1.8 files.
3. Keep manifest.webmanifest and icon files unchanged.
4. Commit and deploy.
5. Refresh the site / reopen the installed web app.
6. Test: open Customer list, search by name/phone, open a profile, create a repair with a phone number, create a sale with the same phone number, then confirm both appear under one customer.
7. Test existing repair, sale, All History, Recycle Bin, restore, and cancel/undo functions.

Validation:
- JavaScript syntax and HTML element references must be checked before deployment.
- Live Firebase/browser testing is still required after deployment.
