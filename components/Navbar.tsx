'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const navItems = [
  { href: '/', label: 'HEM' },
  { href: '/projekt', label: 'PROJEKT' },
  { href: '/cv', label: 'CV' },
  { href: '/kontakt', label: 'KONTAKT' },
]

export default function Navbar() {
  const pathname = usePathname()
  const [clock, setClock] = useState('00:00:00')

  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString('sv-SE'))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [])

  return (
    <nav className="site-nav">
      <span className="nav-prompt">C:\STEFAN&gt;</span>
      {navItems.map(({ href, label }) => {
        const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
        return (
          <Link
            key={href}
            href={href}
            className={active ? 'active' : ''}
            aria-current={active ? 'page' : undefined}
          >
            {label}
          </Link>
        )
      })}
      <span className="nav-clock">{clock}</span>
    </nav>
  )
}
