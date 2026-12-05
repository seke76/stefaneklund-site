import { NextResponse, type NextRequest } from 'next/server'
import { noTrackCookie, verifySession } from '../_lib/session'

/** "Don't count my visits" for a browser that was signed in before login started setting it. */
export async function GET(req: NextRequest) {
  const res = NextResponse.redirect(new URL('/admin', req.url))
  if (await verifySession()) res.cookies.set(...noTrackCookie)
  return res
}
