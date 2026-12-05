import type { Metadata } from 'next'
import PageView from '@/components/PageView'
import AboutSection from '@/components/AboutSection'
import CVSection from '@/components/CVSection'

export const metadata: Metadata = { title: 'CV // stefaneklund.se' }

export default function CvPage() {
  return (
    <>
      <AboutSection />
      <CVSection />
      <PageView page="cv" />
    </>
  )
}
