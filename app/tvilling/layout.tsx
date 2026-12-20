import type { Metadata, Viewport } from 'next'
import './tvilling.css'

export const metadata: Metadata = {
  title: 'Tvillingstjärnan',
  description: 'Ett rymdskjutarspel i 8-bitarsstil där två spelare flyger samtidigt vid samma dator. Samla kapslar, välj vapen och besegra Frostvalen.',
}

export const viewport: Viewport = { themeColor: '#070b1e' }

// Own root layout so the main site's styles don't apply; the page is just a scaled-up canvas.
export default function TvillingLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="sv">
      <body>{children}</body>
    </html>
  )
}
