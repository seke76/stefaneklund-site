import type { Metadata } from 'next'
import PageView from '@/components/PageView'
import TvillingGame from './_components/game'

export const metadata: Metadata = {
  title: 'Tvillingstjärnan',
  alternates: { canonical: 'https://stefaneklund.se/tvilling' },
}

export default function TvillingPage() {
  return (
    <>
      <TvillingGame />
      <PageView page="tv" />
    </>
  )
}
