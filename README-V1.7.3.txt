MY LIFE OS V1.7.3 — MULTI-ITEM SALES INVOICE

This focused update changes the sales form from one product per sale to one invoice containing multiple product lines.

Changes:
- One sales record can contain up to 100 different product lines.
- Each line has its own product name, quantity, and unit price.
- Users can add or remove product lines; at least one line remains.
- Each line total and invoice grand total calculate automatically.
- Customer Name is entered once for the invoice and remains optional.
- Home Search, All History Search, All History details, and Recycle Bin details include all item names and itemized invoice details.
- Existing V1.7.2 single-item sales records remain readable and editable as one-line invoices.
- Editing an existing sale preserves its record ID and writes the usual edit audit event.

Data compatibility:
- Existing Firebase project, owner UID, and users/{owner}/v1records collection are unchanged.
- New sales records keep an `items` array and `total`, while retaining summary fields for existing search/history paths.
- No migration or deletion of existing records is performed.

Deployment:
1. Back up the current GitHub repository files.
2. Replace index.html, app.js, and sw.js with these V1.7.3 files.
3. Keep manifest.webmanifest and icon files unchanged.
4. Commit changes, then hard-refresh the app (Ctrl+F5 on desktop; refresh/close and reopen on mobile).
5. Test a new sale with at least two items, confirm the grand total, then search by each item name in Home Search and All History.

Validation performed: JavaScript syntax, required HTML IDs, version/cache references, and isolated item-total logic checked. Live Firebase transaction and browser interaction testing still need to be done after deployment.
