import type { Metadata } from 'next'
import PageView from '@/components/PageView'
import Library from '../_components/library'

export const metadata: Metadata = { title: 'Övningar – BDY Day' }

export default function LibraryPage() {
  return (
    <>
      <Library />
      <PageView page="bd_lib" />
    </>
  )
}
