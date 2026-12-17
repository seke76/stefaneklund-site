import type { Metadata, Viewport } from 'next'
import { Cinzel, EB_Garamond } from 'next/font/google'
import './alchemy.css'

const display = Cinzel({ subsets: ['latin'], weight: ['500', '700'], variable: '--font-display' })
const body = EB_Garamond({ subsets: ['latin'], variable: '--font-body' })

export const metadata: Metadata = {
  title: 'Alchemy – The Last Transmutation',
  description: 'Ett alkemiskt pusselspel med 2048-känsla. Svep, smält samman, upptäck recept och skapa De vises sten.',
}

export const viewport: Viewport = { themeColor: '#07090b', viewportFit: 'cover' }

// Own root layout, like the other games: its own dark look, nothing from the main site.
export default function AlchemyLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="sv" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  )
}
