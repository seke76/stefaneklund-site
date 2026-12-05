import type { Metadata } from 'next'
import Screensaver from './_components/screensaver'

export const metadata: Metadata = {
  title: 'Screensaver',
  alternates: { canonical: 'https://stefaneklund.se/screensaver' },
}

export default function ScreensaverPage() {
  return <Screensaver />
}
