const competencies = [
  { area: 'PRODUKTLEDNING', items: ['Strategi', 'Prioritering', 'OKR:er', 'Kravhantering', 'Discovery', 'Roadmap'] },
  { area: 'TEKNISK PRODUKT', items: ['API', 'REST', 'Integrationer', 'B2B SaaS', 'Arkitektur'] },
  { area: 'LEDARSKAP', items: ['PM-ledarskap', 'Organisationsutveckling', 'Mål och uppföljning', 'Personalansvar'] },
  { area: 'ARBETSSÄTT', items: ['Agilt', 'Scrum', 'Jira', 'Miro', 'Productboard'] },
  { area: 'DATA & TEKNIK', items: ['SQL', 'JavaScript', 'Metabase', 'Dataanalys'] },
  { area: 'PROJEKTLEDNING', items: ['Planering', 'Koordinering', 'Riskhantering', 'Leverans'] },
  { area: 'KOMMERSIELLT', items: ['Pricing', 'Business cases', 'Kund- och partnersamarbeten'] },
]

const entries = [
  {
    years: ['2026', '→ nu'],
    role: 'Product Manager, Payments',
    company: 'FINDITY',
    points: [
      'Äger betalningsområdet i en plattform som 20 000 företag använder: kortkopplingar, transaktioner, betalningar, fakturering, licensiering och digitala kvitton.',
      'Ansvarar för flödet bakom 200 000 korttransaktioner i månaden.',
    ],
  },
  {
    years: ['2025', '→ 2026'],
    role: 'Product Management Lead',
    company: 'FINDITY',
    points: [
      'Personalansvar för 6 Product Managers, varav jag själv rekryterade 3.',
      'Utvecklade arbetssätt för PM-processer och uppföljning, inklusive ett utvärderingsramverk.',
      'Satte produktmål och OKR:er för produktorganisationen tillsammans med ledningen.',
      'Ansvarade för produktstrategi, roadmap och prisstrategi, i nära samarbete med UX- och Growth-ledningen.',
    ],
  },
  {
    years: ['2018', '→ 2025'],
    role: 'Product Manager – API, plattform och integrationer',
    company: 'FINDITY',
    points: [
      'Ledde produktarbetet för API, plattform och integrationer i en B2B SaaS-plattform för utläggshantering, där en miljon utlägg skapas varje månad.',
      'Drev migreringen av partnerintegrationer till API. I dag är samtliga partners anslutna via API.',
      'Byggde bort teknisk skuld med ett nytt REST-ramverk för API-produkterna. Resultatet: 100 % av kunderna automatiserar sin lösning med API-integrationer.',
      'Byggde och lanserade en developer portal och funktionalitet för externa partners.',
    ],
  },
  {
    years: ['2011', '→ 2018'],
    role: 'Senior Teknisk Konsult',
    company: 'OPENTEXT',
    points: [
      'Kombinerade teknisk leverans, arkitektur och projektledning i komplexa kundmiljöer inom bank, försäkring och offentlig sektor.',
      'Levererade avancerade lösningar för bland andra Länsförsäkringar, SEB och Region Skåne.',
      'Fick utökat ansvar för större projekt och mer avancerat arkitekturarbete när StreamServe blev en del av OpenText.',
    ],
  },
  {
    years: ['1998', '→ 2011'],
    role: 'IT-konsult',
    company: 'STREAMSERVE',
    points: [
      'Utvecklade och implementerade lösningar för output management och affärsdokument i större organisationer.',
      'Var med och byggde upp e-fakturalösningen på Bankgirot, svensk betalinfrastruktur som fortfarande är i drift.',
      'Transformerade data från XML och andra textformat till print, PDF, e-faktura och integrationer.',
    ],
  },
]

const education = [
  { year: '2024', name: 'Cybersäkerhet, 3 hp', where: 'Linköpings universitet' },
  { year: '2022', name: 'PSPO – Professional Scrum Product Owner', where: 'ProAgile' },
  { year: '2017', name: 'IT-arkitekt Master', where: 'Dataföreningen Kompetens' },
  { year: '1996', name: '4-årig teknisk linje, datakommunikation och nätverk', where: 'Åsö gymnasium' },
]

export default function CVSection() {
  return (
    <>
      <section id="kompetenser" className="cv-part">
        <div className="section-header">
          <div className="section-cmd">&gt; ls ~/kompetenser/</div>
          <div className="section-title">KOMPETENSER</div>
          <div className="section-divider" data-label="SKILLS.cfg" />
        </div>

        <div className="skill-groups">
          {competencies.map(({ area, items }) => (
            <div className="skill-group" key={area}>
              <div className="skill-group-name">{area}</div>
              <div className="tl-tags">
                {items.map((t) => <span className="tag" key={t}>{t}</span>)}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="cv" className="cv-part">
        <div className="section-header">
          <div className="section-cmd">&gt; cat erfarenhet.log</div>
          <div className="section-title">ERFARENHET</div>
          <div className="section-divider" data-label="TIMELINE.txt" />
        </div>

        <div className="timeline">
          {entries.map(({ years, role, company, points }) => (
            <div className="tl-entry" key={role}>
              <div className="tl-years">
                {years[0]} <span className="tl-years-to">{years[1]}</span>
              </div>
              <div className="tl-body">
                <div className="tl-role">{role}</div>
                <div className="tl-company">{company}</div>
                <ul className="tl-desc tl-points">
                  {points.map((p) => <li key={p}>{p}</li>)}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="utbildning" className="cv-part">
        <div className="section-header">
          <div className="section-cmd">&gt; cat utbildning.txt</div>
          <div className="section-title">UTBILDNING</div>
          <div className="section-divider" data-label="CERTS.lst" />
        </div>

        <ul className="edu-list">
          {education.map(({ year, name, where }) => (
            <li key={name}>
              <span className="edu-year">{year}</span>
              <span>
                <span className="edu-name">{name}</span>
                <span className="edu-where">{where}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="edu-lang">
          <span>SPRÅK:</span> svenska (modersmål), engelska (flytande i tal och skrift)
        </p>
      </section>
    </>
  )
}
