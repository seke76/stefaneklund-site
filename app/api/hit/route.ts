import { resolveBeacon } from '@/lib/apps'
import { track } from '@/lib/stats'

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse/i

/**
 * Beacon from the browser (components/PageView.tsx). Only names listed in lib/apps.ts are
 * counted; anything else is ignored. Counts only; nothing about the visitor is stored.
 */
export async function POST(req: Request) {
  const hit = resolveBeacon((await req.text()).slice(0, 40))
  if (hit && !BOT.test(req.headers.get('user-agent') ?? '')) await track(...hit)
  return new Response(null, { status: 204 })
}
