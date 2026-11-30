import Image from 'next/image'
import Link from 'next/link'
import profilePic from '@/public/images/stefan-profil.webp'

const shortcuts = [
  { href: '/projekt', label: 'PROJEKT', hint: 'Appar och spel jag byggt' },
  { href: '/cv', label: 'CV', hint: 'Om mig och erfarenhet' },
  { href: '/kontakt', label: 'KONTAKT', hint: 'Hör av dig' },
]

export default function Hero() {
  return (
    <section id="hero">
      <div className="hero-grid">
        <figure className="player-card">
          <div className="player-screen">
            <Image
              src={profilePic}
              alt="Stefan Eklund i retrostil – solnedgång, palmer och stadssiluett"
              placeholder="blur"
              loading="eager"
              fetchPriority="high"
              sizes="(max-width: 860px) 300px, 360px"
              className="player-img"
            />
            <span className="player-corner tl" />
            <span className="player-corner tr" />
            <span className="player-corner bl" />
            <span className="player-corner br" />
          </div>
        </figure>

        <div className="hero-text">
          <h1 className="hero-tagline glitch">STEFAN EKLUND</h1>
          <div className="hero-sub">
            // UTVECKLARE &amp; SKAPARE
            <span className="hero-sub-sep"> &nbsp;·&nbsp; </span>
            <span className="hero-sub-place">STOCKHOLM, SE</span>
          </div>

          <nav className="hero-links" aria-label="Genvägar">
            {shortcuts.map(({ href, label, hint }) => (
              <Link key={href} href={href} className="hero-link">
                <span className="hero-link-label">{label}</span>
                <span className="hero-link-hint">{hint}</span>
                <span className="hero-link-arrow" aria-hidden>→</span>
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </section>
  )
}
