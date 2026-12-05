MY LIFE OS V1.6 — SEPARATE RECORD VIEWS

Based on V1.5. This update keeps the existing Firebase collection and records.

Home now provides four separate views:
1. လက်ခံထားတဲ့ဖုန်းမှတ်တမ်း — active repair intake records only. Cancelled and Recycle Bin records are excluded.
2. All History — the complete chronological activity log, including receive, sale, edits, cancellations, restores, and permanent-delete audit events.
3. Recycle Bin — records temporarily moved to the bin; Restore and Permanent Delete actions remain here.
4. အပြီးတိုင်ဖျက်ထားသောမှတ်တမ်း — a separate audit-only list of permanent deletions. It shows record type, record ID, and deletion date/time. Original personal details are intentionally redacted and cannot be restored.

Update files on the existing GitHub Pages repository:
- index.html
- app.js
- sw.js

Keep existing Firebase configuration, Firestore data, manifest.webmanifest, and icon files.

Important:
- Back up the current V1.5 files before replacing them.
- Test using dummy records first.
- Do not use Permanent Delete on real customer records until Firestore permissions and live behavior are verified.
- This package has been syntax/static checked. Live Firebase testing has not been performed in this environment.
