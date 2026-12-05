MY LIFE OS V1.7.1 — QUALITY & STABILITY UPDATE

Based on the user's V1.7 Repair Status build. This update focuses on improving existing functions; it does not add a new business module.

Included refinements:
- More forgiving search: token and compact matching, Myanmar digit conversion, and phone-number matching across common Myanmar local (+95 / 09) formats.
- Home search clear button.
- All History grouped by activity date for easier reading; existing filters remain.
- Common repair-issue quick-fill buttons; they only fill the existing Error field.
- Sales quantity +/- controls; existing quantity and total calculations are retained.
- Phone values entered with Myanmar numerals are saved as standard digits while preserving spaces.
- Unsaved-form warning when navigating away, logging out, or closing/reloading the tab.
- Safer repair status transitions: confirmation before Delivered / Returned Unrepaired and before reopening a final status; reason required for Returned Unrepaired.
- Clear offline warning; writes remain disabled until cloud sync is confirmed.
- Service-worker cache version bumped to V1.7.1.

Preserved:
- Firebase project configuration, owner UID, collection path users/{owner}/v1records.
- Existing login, password reset, repair intake, sales, search, All History, Recycle Bin, restore, permanent-delete audit, and repair-status data structure.
- No Firestore rules or existing records are modified by this package.

Upload only index.html, app.js, and sw.js to the existing GitHub Pages repository. Keep manifest.webmanifest and icon files already in the repository. Back up the current deployed files first.

Validation performed:
- JavaScript syntax check.
- HTML ID duplicate check and referenced-ID check.
- Search matching unit tests for U Ba, partial phone numbers, Myanmar numerals, +95 vs 09, and multi-token model/error queries.
- Static check of service-worker cache/version references.

Not yet verified:
- Live Firebase behavior, current Firestore Security Rules, multi-device concurrent edits, offline persistence, and backup coverage. Test with dummy records before using irreversible actions on real customer data.
