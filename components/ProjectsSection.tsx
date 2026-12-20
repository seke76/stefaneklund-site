import ShareButton from './ShareButton'

type Project = {
  num: string
  name: string
  desc: string
  // Missing while the project isn't published yet; the card is then not a link.
  href?: string
  status: 'live' | 'wip'
}

const projects: Project[] = [
  {
    num: '01',
    name: 'WHENWORKS',
    desc: 'Hitta en tid som passar alla. Skapa ett event, dela en länk och se vem som kan när. Inga konton, ingen inloggning.',
    href: '/whenworks',
    status: 'live',
  },
  {
    num: '02',
    name: 'VEM LJUGER?',
    desc: 'Sällskapsspelet där alla utom spionen får samma hemliga ord. En telefon, 3–12 spelare, svenska kategorier. Installeras som app och funkar offline.',
    href: '/vemljuger',
    status: 'live',
  },
  {
    num: '03',
    name: 'BDY DAY',
    desc: 'Vad vill du träna idag? Svara på fyra frågor och få ett färdigt kroppsviktspass med animerade övningar, timer eller set × reps. Löparstyrka ingår. Gratis, utan konto.',
    href: '/bdyday',
    status: 'live',
  },
  {
    num: '04',
    name: 'EKORRHJULET',
    desc: 'Ett livsspel i 90-talsanda. Varje vecka har 60 timmar att fördela mellan jobb, plugg, mat och nöje. 1–4 spelare vid samma skärm, med datorspelaren Egon som motståndare och egen chiptune-musik. Spelas bäst på dator.',
    href: '/ekorrhjulet',
    status: 'live',
  },
  {
    num: '05',
    name: 'SCREENSAVER',
    desc: 'En generativ skärmsläckare för en extra skärm: flödesfält, fågelflockar, kaotiska attraktorer, slemmögel och en partikelklocka. Byter scen av sig själv.',
    href: '/screensaver',
    status: 'live',
  },
  {
    num: '06',
    name: 'TVILLINGSTJÄRNAN',
    desc: 'Ett rymdskjutarspel i 8-bitarsstil där två spelare flyger samtidigt vid samma dator. Samla kapslar, välj vapen på mätaren och ta er tillsammans genom isbergen till Frostvalen. Egen chiptune-musik.',
    href: '/tvilling',
    status: 'live',
  },
  {
    num: '07',
    name: 'STOA',
    desc: 'Stoicism som man tränar. Dagens tanke, en övning om dagen och en kort kvällsgenomgång, plus hjälp när något händer just nu. Inget konto, allt sparas i telefonen.',
    status: 'wip',
  },
]

export default function ProjectsSection() {
  return (
    <section id="projekt">
      <div className="section-header">
        <div className="section-cmd">&gt; ls -la ~/projekt/</div>
        <div className="section-title">PROJEKT</div>
        <div className="section-divider" data-label="CATALOG.idx" />
      </div>

      <div className="projects-grid">
        {projects.map(({ num, name, desc, href, status }) => {
          const external = href !== undefined && !href.startsWith('/')
          return (
            <div key={num} className={`project-card${href ? '' : ' wip'}`} data-num={num}>
              <span className={`project-status${status === 'live' ? ' live' : ''}`}>
                {status === 'live' ? 'LIVE' : 'WIP'}
              </span>
              <div className="project-name">
                {href ? (
                  // The link's ::after covers the whole card, so the card stays clickable.
                  <a
                    className="project-open"
                    href={href}
                    {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
                  >
                    {name}
                  </a>
                ) : (
                  name
                )}
              </div>
              <div className="project-desc">{desc}</div>
              <div className="project-foot">
                {href ? (
                  <>
                    <span className="project-go" aria-hidden>ÖPPNA →</span>
                    <ShareButton path={href} title={name} />
                  </>
                ) : (
                  <span className="project-soon">… KOMMER SNART</span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
