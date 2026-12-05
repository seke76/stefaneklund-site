<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Documentation lives next to the code

- `app/whenworks/README.md` describes how Whenworks works: pages, flows, data model, security rules and config. **Whenever a change alters any of these, update that README in the same commit.** Keep it describing the current state; don't add a changelog.
- The same goes for `app/admin/README.md` (login, statistics, what the admin page shows).
- Exact fields and types belong in `app/whenworks/_lib/types.ts` (with short comments). The README explains concepts and links to the code instead of copying field lists.
- The README is written in Swedish for the site owner; code and code comments are in English.

# Every app is on the admin page

An app is any folder under `app/` except `(site)`, `admin` and `api`. Every app — including new ones you create, without being asked — must be registered for the admin statistics in the same change that adds it:

1. Add it to `APPS` in `lib/apps.ts` (id = folder name). List what is worth counting: at least visits, plus the app's core action (a played round, a finished workout, a created event…). Each metric gets a beacon name.
2. Send the beacons: `<PageView page="…" />` on its pages, and `beacon('…')` from `components/PageView.tsx` where the core action happens. Count only; never send anything about the user.
3. Add a short *Statistik* section to the app's README saying what is counted.

The admin page then shows the app automatically. `npm run build` runs `scripts/check-apps.mjs`, which fails the build if an app folder is missing from `lib/apps.ts` or never sends a beacon.

Also add the app to the project list in `components/ProjectsSection.tsx` when it goes live.
