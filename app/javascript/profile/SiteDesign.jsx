import React from 'react';

function ClassicPage() {
  return <svg aria-hidden="true" viewBox="0 0 320 133" className="design-page" fontFamily="Arial, sans-serif">
      <defs>
        <linearGradient id="classic-bar" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#698e1a" /><stop offset="1" stopColor="#94b339" />
        </linearGradient>
      </defs>
      <rect width="320" height="133" fill="#e6e7e9" />
      <rect width="320" height="23" fill="url(#classic-bar)" />
      <path fill="#344516" d="M15 10l10-5 8 3v7l-10 5-8-3z" />
      <path fill="#dce1cb" d="M16 12l7 3 9-5v4l-9 5-7-3z" />
      <path fill="#5d8222" d="M14 10l10-6 9 3.5-10.5 6z" />
      <path fill="none" stroke="#fff" strokeWidth="1.25" d="M20 11l7-4m-6.8 1l6 2.4" />
      <text x="37" y="16" fill="white" fontWeight="bold" fontSize="13" letterSpacing="-.5">memverse</text>
      <g fill="#f4f7e8"><circle cx="253" cy="11.5" r="3.5" /><rect x="260" y="10" width="34" height="3" rx="1.5" /></g>
      <rect y="23" width="320" height="15" fill="#252526" />
      <rect y="23" x="16" width="39" height="15" fill="#3e4140" />
      {['HOME', 'LEARN', 'REVIEW', 'ACCOUNT', 'CONTACT', 'BLOG', 'HELP'].map((t, i) => <text key={t} x={35 + i * 41} y="33" textAnchor="middle" fontSize="5.7" fontWeight="bold" fill={i ? 'white' : '#bee84b'}>{t}</text>)}
      <rect y="38" width="320" height="12" fill="#373739" />
      {[20, 53, 101, 147].map((x, i) => <rect x={x} y="43" width={[23, 38, 36, 22][i]} height="2.2" rx="1" key={x} fill={i ? '#abce56' : '#f6d045'} />)}
      {[16, 163].map((x, i) => <g transform={'translate(' + x + ' 57)'} key={x}>
        <rect width="141" height="40" rx="3.2" fill="white" stroke="#c1c3c2" />
        <circle cx="14.5" cy="13" r="7" fill="#e8b527" />
        {i ? <path stroke="white" strokeWidth="1.6" d="M12 16v-4m3 4V9m3 7v-6" /> : <text x="10" y="20" fontFamily="Georgia, serif" fontSize="17" fill="white">“</text>}
        <text x="27" y="15.5" fill="#425c12" fontSize="8.2" fontWeight="bold">{i ? 'Verses Memorized' : 'Verse of the Minute'}</text>
        <rect x="27" y="22" width="98" height="2.6" rx="1" fill="#babdbd" />
        <rect x="27" y="28" width={i ? 49 : 72} height="2.6" rx="1" fill="#c9cccd" />
      </g>)}
      <rect x="16" y="104" width="288" height="34" rx="3" fill="white" stroke="#bec0c0" />
      <rect x="16" y="104" width="70" height="14" rx="2" fill="#789725" />
      <text x="29" y="113.5" fontSize="7" fill="white" fontWeight="bold">Dashboard</text>
      <path d="M86 104h218v14H86z" fill="#444646" />
      {[104, 178, 245].map(x => <rect x={x} key={x} y="110" width="41" height="2.6" rx="1" fill="#d8d9d9" />)}
      <rect x="29" y="126" width="75" height="3.4" fill="#98ac69" rx="1.5" />
    </svg>;
}
function ModernPage({ dark }) {
  const surface = dark ? '#1d3046' : '#fffefd';
  const ink = dark ? '#f1e9db' : '#253b54';
  const accent = dark ? '#e5ac83' : '#98512f';
  const rule = dark ? '#41546a' : '#d5dce1';
  return <svg aria-hidden="true" viewBox="0 0 320 133" className="design-page" fontFamily="Arial, sans-serif">
      <rect width="320" height="133" fill={dark ? '#142132' : '#f7f4ee'} />
      <rect width="320" height="26" fill={surface} />
      <path d="M0 1h320" stroke="#284b75" strokeWidth="2" />
      <path d="M0 26h320" stroke={rule} />
      <g transform="translate(13,6.5) scale(.3)">
        <circle cx="24" cy="24" r="23" fill={ink} />
        <path d="M8 31V19c0-6 8-6 8 0v12m0-12c0-6 8-6 8 0v12m4-15 6.5 15L41 16" fill="none" stroke={surface} strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <text x="30" y="17.2" fill={ink} fontSize="11" fontWeight="bold" letterSpacing="-.4">memverse</text>
      {['Today', 'Review passages', 'Practice', 'My verses', 'Account'].map((t, i) => <text key={t} x={[120, 148, 207, 243, 281][i]} y="16.2" fontSize="5.8" fill={i ? ink : accent}>{t}</text>)}
      <text x="35" y="53" fill={ink} fontFamily="Georgia, serif" fontSize="16.8" letterSpacing="-.25">Today’s review</text>
      {[35, 164].map((x, i) => <g transform={'translate(' + x + ' 63)'} key={x}>
        <rect width="121" height="60" fill={surface} rx="2" stroke={rule} />
        {!i && <path d="M0 0h121" stroke={ink} strokeWidth="1.6" />}
        <text x="10" y="25" fill={ink} fontFamily="Georgia, serif" fontSize="21">{i ? '3' : '8'}</text>
        <text x="25" y="25" fill={ink} fontFamily="Georgia, serif" fontSize="9.3">{i ? 'references due' : 'verses due'}</text>
        <rect x="10" y="34" width="73" height="16" rx="1.5" fill={i ? surface : accent} stroke={i ? rule : accent} />
        <text x="16" y="44.4" fontSize="6.2" fill={i ? ink : surface}>{i ? 'Review references' : 'Review passages'}</text>
        <path d="M71 42h6m-2.8-2.8L77 42l-2.8 2.8" stroke={i ? ink : surface} fill="none" strokeWidth=".8" />
      </g>)}
    </svg>;
}
export function SiteDesign({ value, saved, onChange, dark }) {
  return <section className="profile-section site-design" id="design" aria-labelledby="design-heading">
      <div className="section-title">
        <h2 id="design-heading">Site design</h2>
        <p id="design-help">Switch anytime. Your verses and progress stay the same.</p>
      </div>
      <div className="design-pair" role="radiogroup" aria-labelledby="design-heading" aria-describedby="design-help">
        {['Classic', 'Modern'].map(name => <label key={name} className="design-choice">
            <input type="radio" name="site-design" aria-label={name} value={name} checked={name.toLowerCase() === value} aria-describedby={name.toLowerCase() === saved ? 'design-current' : undefined} onChange={() => onChange(name.toLowerCase())} />
            <span className="design-frame">
              <span className="design-art" aria-hidden="true">
                {name === 'Modern' ? <ModernPage dark={dark} /> : <ClassicPage />}
              </span>
              <span className="design-caption">
                <span>{name}</span>
                {name.toLowerCase() === saved && <span id="design-current">Current</span>}
                <span className="design-mark" aria-hidden="true">
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                    <path d="M3 8.1 6.5 11.6 13 4.7" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </span>
            </span>
          </label>)}
      </div>
    </section>;
}
