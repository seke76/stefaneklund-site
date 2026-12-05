'use client'

import { useState } from 'react'
import { beacon } from './PageView'

/**
 * Small "share" control for a project card. Opens the phone's share sheet where there is
 * one; otherwise copies the link and briefly says so.
 */
export default function ShareButton({ path, title }: { path: string; title: string }) {
  const [copied, setCopied] = useState(false)

  async function share() {
    beacon(`share:${path}`)
    const url = new URL(path, window.location.origin).toString()
    const isTouch = window.matchMedia('(pointer: coarse)').matches
    if (isTouch && navigator.share) {
      try {
        await navigator.share({ title, url })
        return
      } catch (e) {
        // Cancelled by the user: do nothing. Any other failure falls back to copying.
        if (e instanceof DOMException && e.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      window.prompt('Kopiera länken:', url)
    }
  }

  return (
    <button
      type="button"
      className={`project-share${copied ? ' copied' : ''}`}
      onClick={share}
      aria-label={`Dela länk till ${title}`}
    >
      {copied ? '✓ LÄNK KOPIERAD' : '⧉ DELA'}
    </button>
  )
}
