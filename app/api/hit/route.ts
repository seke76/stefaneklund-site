import type { NextRequest } from 'next/server'
import { NO_TRACK_COOKIE, track, type AppId } from '@/lib/stats'

/** Pages that may be counted, and the counter each one bumps. Anything else is ignored. */
const PAGES: Record<string, [AppId, string]> = {
  home: ['site', 'view_home'],
  ww: ['whenworks', 'view_landing'],
  ww_guest: ['whenworks', 'view_guest'],
  ww_org: ['whenworks', 'view_organizer'],
  vl: ['vemljuger', 'view_landing'],
  vl_round: ['vemljuger', 'round'],
}

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse/i

/**
 * Page view beacon from <PageView>. Counts only; nothing about the visitor is stored.
 * Bots and the site owner's own browsers (NO_TRACK_COOKIE) are skipped.
 */
export async function POST(req: NextRequest) {
  const page = PAGES[(await req.text()).slice(0, 20)]
  const skip = BOT.test(req.headers.get('user-agent') ?? '') || req.cookies.has(NO_TRACK_COOKIE)
  if (page && !skip) await track(...page)
  return new Response(null, { status: 204 })
}
