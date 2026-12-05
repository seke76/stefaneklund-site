const stats = [
  { label: 'ERFARENHET', value: '25+', text: 'ÅR INOM IT' },
  { label: 'API', value: '100 %', text: 'AV KUNDERNA AUTOMATISERAR VIA API EFTER MITT NYA REST-RAMVERK' },
  { label: 'LEDARSKAP', value: '6', text: 'PRODUCT MANAGERS I MITT TEAM – HÄLFTEN REKRYTERADE JAG SJÄLV' },
]

export default function AboutSection() {
  return (
    <section id="om-mig">
      <div className="section-header">
        <div className="section-cmd">&gt; cat om_mig.txt</div>
        <div className="section-title">OM MIG</div>
        <div className="section-divider" data-label="README.md" />
      </div>

      <div className="about-grid">
        <div className="about-text">
          <p>
            Jag heter <strong>Stefan Eklund</strong> och är senior teknisk produktledare med
            över 25 år inom IT. Jag har en bakgrund inom utveckling, arkitektur, teknisk
            projektledning och produktledning.
          </p>
          <p>
            Jag kombinerar stark teknisk förståelse med förmågan att översätta behov till
            tydliga krav, prioriteringar och genomförbara lösningar. Jag driver produkter och
            tekniska initiativ hela vägen från idé till utveckling, leverans och förvaltning,
            nära verksamhet, användare, utvecklingsteam och externa partners.
          </p>
          <p>
            På fritiden bygger jag egna appar och spel, som du hittar under{' '}
            <a href="/projekt" className="inline-link">projekt</a>.
          </p>
        </div>

        <div>
          {stats.map(({ label, value, text }) => (
            <div className="stat-box" data-label={label} key={label}>
              <div className="stat-value">{value}</div>
              <div className="stat-label">{text}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
