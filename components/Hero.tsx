import Image from 'next/image'
import profilePic from '@/public/images/stefan-profil.webp'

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

          <div className="hero-welcome">
            <p className="hero-welcome-title">
              <span className="hero-gear" aria-hidden>⚙</span> VÄLKOMMEN IN I VERKSTADEN
            </p>
            <p>
              Här skruvar jag ihop appar, spel och små verktyg av kod, kaffe och ren envishet.
              Gammal skola i hjärtat, ny teknik i händerna. Gör det själv, utan krusiduller.
            </p>
            <p>Dörren står öppen. Kika runt via menyn där uppe.</p>
          </div>
        </div>
      </div>
    </section>
  )
}
