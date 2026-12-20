/**
 * Every app on the site, in one place. The admin page, the page-view endpoint (/api/hit)
 * and the build check (scripts/check-apps.mjs) all read this list, so a new app shows up
 * on the admin page as soon as it is added here.
 *
 * Each app counts with beacons: the browser POSTs a short name to /api/hit, which bumps
 * the matching daily counter `st:{id}:{metric}:{day}` in lib/stats.ts. Nothing about the
 * visitor is stored.
 */

export type Metric = {
  /** Counter name, e.g. 'view' or 'round'. */
  key: string
  /** Shown on the admin page. */
  label: string
  /** Beacon name the browser sends (max 20 characters, unique across all apps). */
  beacon: string
  /** Also draw a daily bar chart for it on the admin page. */
  chart?: boolean
}

export type AppDef = {
  /** Folder under app/ (also the stats key). 'site' is the main site. */
  id: string
  name: string
  /** Where the app lives, used to count shares from the project cards. */
  path: string
  metrics: Metric[]
  /** The admin page has a hand-made section for this app instead of the generic one. */
  customAdmin?: boolean
}

export const APPS = [
  {
    id: 'site',
    name: 'Hemsidan',
    path: '/',
    metrics: [
      { key: 'view_home', label: 'Besök på startsidan', beacon: 'home', chart: true },
      { key: 'view_projekt', label: 'Besök på Projekt', beacon: 'projekt', chart: true },
      { key: 'view_cv', label: 'Besök på CV', beacon: 'cv', chart: true },
      { key: 'view_kontakt', label: 'Besök på Kontakt', beacon: 'kontakt' },
    ],
  },
  {
    id: 'whenworks',
    name: 'Whenworks',
    path: '/whenworks',
    customAdmin: true,
    metrics: [
      { key: 'view_landing', label: 'Besök på startsidan', beacon: 'ww' },
      { key: 'view_guest', label: 'Besök på gästsidor', beacon: 'ww_guest' },
      { key: 'view_organizer', label: 'Besök på arrangörssidor', beacon: 'ww_org' },
    ],
  },
  {
    id: 'vemljuger',
    name: 'Vem ljuger?',
    path: '/vemljuger',
    metrics: [
      { key: 'round', label: 'Spelade rundor', beacon: 'vl_round', chart: true },
      { key: 'view_landing', label: 'Besök', beacon: 'vl', chart: true },
    ],
  },
  {
    id: 'bdyday',
    name: 'BDY Day',
    path: '/bdyday',
    metrics: [
      { key: 'workout_done', label: 'Genomförda pass', beacon: 'bd_done', chart: true },
      { key: 'workout_start', label: 'Startade pass', beacon: 'bd_start', chart: true },
      { key: 'view', label: 'Besök', beacon: 'bd', chart: true },
      { key: 'view_library', label: 'Besök i övningsbiblioteket', beacon: 'bd_lib' },
    ],
  },
  {
    id: 'ekorrhjulet',
    name: 'Ekorrhjulet',
    path: '/ekorrhjulet',
    metrics: [
      { key: 'game_new', label: 'Nya spel', beacon: 'ek_new', chart: true },
      { key: 'game_over', label: 'Avslutade spel', beacon: 'ek_over', chart: true },
      { key: 'view', label: 'Besök', beacon: 'ek', chart: true },
    ],
  },
  {
    id: 'screensaver',
    name: 'Screensaver',
    path: '/screensaver',
    metrics: [
      { key: 'view', label: 'Starter', beacon: 'ss', chart: true },
      { key: 'run_10m', label: 'Gick minst 10 min', beacon: 'ss_10m', chart: true },
      { key: 'run_1h', label: 'Gick minst 1 timme', beacon: 'ss_1h' },
    ],
  },
  {
    id: 'tvilling',
    name: 'Tvillingstjärnan',
    path: '/tvilling',
    metrics: [
      { key: 'game_start', label: 'Startade spel', beacon: 'tv_start', chart: true },
      { key: 'game_2p', label: 'Spel med två spelare', beacon: 'tv_2p', chart: true },
      { key: 'boss', label: 'Besegrade bossar', beacon: 'tv_boss', chart: true },
      { key: 'view', label: 'Besök', beacon: 'tv', chart: true },
    ],
  },
] as const satisfies readonly AppDef[]

export type AppId = (typeof APPS)[number]['id']

/** Metrics every app has besides its own: shares from the project cards, and errors. */
export const COMMON_METRICS = [
  { key: 'share', label: 'Delningar från projektsidan' },
  { key: 'error', label: 'Fel' },
] as const

/** Beacon name → [app, counter]. Shares arrive as 'share:/path'. */
export function resolveBeacon(name: string): [AppId, string] | null {
  if (name.startsWith('share:')) {
    const app = APPS.find((a) => a.path === name.slice(6) && a.id !== 'site')
    return app ? [app.id, 'share'] : null
  }
  for (const app of APPS) {
    const m = (app.metrics as readonly Metric[]).find((x) => x.beacon === name)
    if (m) return [app.id, m.key]
  }
  return null
}
