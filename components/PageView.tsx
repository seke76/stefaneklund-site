'use client'

import { useEffect } from 'react'

/** Sends one beacon to /api/hit. The names are listed in lib/apps.ts. No cookies, no visitor data. */
export function beacon(name: string) {
  navigator.sendBeacon?.('/api/hit', name)
}

/** Counts one page view for the admin statistics (see lib/apps.ts). */
export default function PageView({ page }: { page: string }) {
  useEffect(() => {
    beacon(page)
  }, [page])
  return null
}
