import type { Metadata, Viewport } from 'next'
import './screensaver.css'

export const metadata: Metadata = {
  title: 'Screensaver',
  description: 'En generativ skärmsläckare: flödesfält, fågelflockar, kaotiska attraktorer, slemmögel och en partikelklocka.',
}

export const viewport: Viewport = { themeColor: '#000000', viewportFit: 'cover' }

// Own root layout so the main site's styles don't apply; the page is just a full-screen canvas.
export default function ScreensaverLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="sv">
      <body>{children}</body>
    </html>
  )
}
