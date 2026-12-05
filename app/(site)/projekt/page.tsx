import type { Metadata } from 'next'
import PageView from '@/components/PageView'
import ProjectsSection from '@/components/ProjectsSection'

export const metadata: Metadata = { title: 'PROJEKT // stefaneklund.se' }

export default function ProjektPage() {
  return (
    <>
      <ProjectsSection />
      <PageView page="projekt" />
    </>
  )
}
