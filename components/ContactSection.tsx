'use client'

import { useEffect, useState } from 'react'

// The address is never written out in the HTML, so simple scrapers don't find it.
// The server render shows a human-readable '[at]' form; the browser swaps in the real
// address and mailto link after load.
const MAIL_USER = 'stefan.eklund76'
const MAIL_DOMAIN = ['gmail', 'com']
const MAIL_MASKED = `${MAIL_USER} [at] ${MAIL_DOMAIN.join(' [punkt] ')}`

export default function ContactSection() {
  const [name, setName] = useState('')
  const [msg, setMsg] = useState('')
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null)
  const [email, setEmail] = useState<string | null>(null)

  useEffect(() => {
    setEmail(`${MAIL_USER}${String.fromCharCode(64)}${MAIL_DOMAIN.join('.')}`)
  }, [])

  function sendMsg() {
    if (!name.trim() || !msg.trim()) {
      setFeedback({ text: '> FEL: name och message krävs.', ok: false })
      return
    }
    setFeedback({ text: `> SIGNAL MOTTAGEN från ${name.trim()}. Svarar inom kort...`, ok: true })
    setName('')
    setMsg('')
  }

  return (
    <section id="kontakt">
      <div className="section-header">
        <div className="section-cmd">&gt; ping {email ?? MAIL_MASKED}</div>
        <div className="section-title">KONTAKT</div>
        <div className="section-divider" data-label="SOCKET.conn" />
      </div>

      <div className="contact-grid">
        <div>
          <a className="contact-line" href={email ? `mailto:${email}` : undefined}>
            <span className="cl-icon">@</span>
            <span className="cl-label">EMAIL</span>
            {email ?? MAIL_MASKED}
          </a>
          <a className="contact-line" href="https://www.linkedin.com/in/steklund/" target="_blank" rel="noreferrer">
            <span className="cl-icon">in</span>
            <span className="cl-label">LINKEDIN</span>
            /in/steklund
          </a>
          <a className="contact-line" href="https://github.com/seke76" target="_blank" rel="noreferrer">
            <span className="cl-icon">&lt;/&gt;</span>
            <span className="cl-label">GITHUB</span>
            github.com/seke76
          </a>
          <a className="contact-line" href="https://www.threads.com/@gedanbarai" target="_blank" rel="noreferrer">
            <span className="cl-icon">◎</span>
            <span className="cl-label">THREADS</span>
            @gedanbarai
          </a>
          <a className="contact-line" href="https://www.tiktok.com/@kaffeochcigg" target="_blank" rel="noreferrer">
            <span className="cl-icon">♪</span>
            <span className="cl-label">TIKTOK</span>
            @kaffeochcigg
          </a>
        </div>

        <div>
          <div style={{ color: 'var(--green-dim)', fontSize: '13px', marginBottom: '1.5rem' }}>
            &gt; Har du ett projekt du vill diskutera, en fråga, eller bara vill säga hej? Hör av dig!
          </div>
          <div className="terminal-input">
            <div className="prompt-line">
              <span className="prompt-icon">user@you:~$</span>
              <input
                type="text"
                placeholder="ditt namn..."
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="prompt-line" style={{ marginTop: '0.5rem' }}>
              <span className="prompt-icon">msg&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;:~$</span>
              <input
                type="text"
                placeholder="ditt meddelande..."
                value={msg}
                onChange={(e) => setMsg(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendMsg()}
              />
            </div>
            <div style={{ marginTop: '1rem' }}>
              <button className="btn" onClick={sendMsg}>SKICKA SIGNAL</button>
            </div>
            {feedback && (
              <div style={{
                marginTop: '0.8rem',
                color: feedback.ok ? 'var(--green-dim)' : '#ff4040',
                fontSize: '12px',
              }}>
                {feedback.text}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
