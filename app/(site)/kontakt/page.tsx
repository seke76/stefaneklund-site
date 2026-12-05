import type { Metadata } from 'next'
import PageView from '@/components/PageView'
import ContactSection from '@/components/ContactSection'

export const metadata: Metadata = { title: 'KONTAKT // stefaneklund.se' }

export default function KontaktPage() {
  return (
    <>
      <ContactSection />
      <PageView page="kontakt" />
    </>
  )
}
