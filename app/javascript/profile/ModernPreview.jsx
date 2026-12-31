import React from 'react';

function Wordmark({ x, y, scale }) {
  const brand = '#284b75';
  return <g transform={'translate('+x+' '+y+') scale('+scale+')'} fill={brand}>
    <circle cx="24" cy="24" r="23" />
    <path d="M8 31V19c0-6 8-6 8 0v12m0-12c0-6 8-6 8 0v12m4-15 6.5 15L41 16" fill="none" stroke="white" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round"/>
    <text x="60" y="36" fontFamily="Arial, sans-serif" fontSize="36" letterSpacing="-1.4" fontWeight="bold">memverse</text>
  </g>
}

function Review() {
  const bg='#f7f4ee', surface='#fffefd', accent='#98512f', ink='#253b54', brand='#284b75', line='#d5dce1';
  return <svg viewBox="0 0 1200 466" aria-hidden="true" width="100%" fontFamily="Arial, sans-serif">
    <rect width="1200" height="590" fill={bg}/>
    <rect y="0" width="1200" height="88" fill={surface}/>
    <rect y="0" width="1200" height="5" fill={brand}/>
    <path d="M0 88H1200" stroke={line} strokeWidth="2"/>
    <Wordmark x={40} y={24} scale={.9}/>
    {['Today','Review passages','Practice','My verses','Progress','Community','Account','Dark'].map((t,i)=>
      <text key={t} x={[353,480,628,740,863,982,1092,1160][i]} y="52" fontSize="18" fill={i===7?accent:ink} textAnchor="middle">{t}</text>)}
    <text x="160" y="180" fill={ink} fontFamily="Georgia,serif" fontSize="55" letterSpacing="-1.3">Today’s review</text>
    {[0,1].map(i=><g key={i} transform={'translate('+(160+i*452)+' 216)'}>
      <rect width="428" height="198" fill={surface} rx="5" stroke={line} strokeWidth="2.6"/>
      {!i && <path d="M0 1H428" stroke={brand} strokeWidth="5"/>}
      <text x="32" y="88" fontFamily="Georgia,serif" fontSize="64" fill={brand}>{i?'3':'8'}</text>
      <text x="78" y="88" fontSize="30" fontFamily="Georgia,serif" fill={ink}>{i?'references due':'verses due'}</text>
      <rect x="32" y="120" width="220" height="46" rx="4" fill={i?surface:accent} stroke={i?line:accent} strokeWidth="2" />
      <text x="50" y="150" fontSize="19" fill={i?ink:surface}>{i?'Review references':'Review passages'}</text>
      <path d="M218 143h16m-6-6 6 6-6 6" stroke={i?ink:surface} strokeWidth="2.2" fill="none"/>
    </g>)}
  </svg>
}

function Hills(){
  return <svg className="cp-hills" aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 710 200">
    <defs>
      <linearGradient id="cp-far"><stop stopColor="#f9fbed" stopOpacity="0"/><stop offset=".46" stopColor="#d5e59d"/><stop offset="1" stopColor="#bccf75"/></linearGradient>
      <linearGradient id="cp-near"><stop stopColor="#e8f2bb" stopOpacity=".25"/><stop offset="1" stopColor="#8dae3d"/></linearGradient>
    </defs>
    <path d="M0 181Q126 148 203 97T380 72Q618 125 710 32V200H0Z" fill="url(#cp-far)" opacity=".55"/>
    <path d="M50 200Q179 77 380 101T710 69V200H0Z" fill="url(#cp-far)" opacity=".8"/>
    <path d="M0 200Q119 133 285 155T710 101V200H0Z" fill="url(#cp-near)" opacity=".63"/>
    <path d="M206 200Q410 144 548 166T710 140V200Z" fill="#95b441" opacity=".46"/>
    <path d="M97 200Q146 173 234 173T401 200" fill="#a7be58" opacity=".36"/>
    <g fill="none" stroke="#7d9a3a" strokeWidth="1.6" strokeLinecap="round">
      <path d="M187 54q5 0 9 5 3-7 11-9M163 73q4 0 7 4 3-5 8-6M686 26q-6 0-10 5-3-6-10-8"/>
    </g>
  </svg>
}

export function Invitation({ label, busy }){
  return <section className="cp-invitation" aria-labelledby="cp-intro">
    <Hills/>
    <div className="cp-offer">
      <div className="cp-offer-heading"><h2 id="cp-intro">Meet Memverse Modern</h2><span>New</span></div>
      <p>Your verses and progress stay the same.<br/>You can switch back to Classic anytime.</p>
      <button type="submit" disabled={busy} className="cp-button cp-try">
        {label}
        <svg aria-hidden="true" width="17" height="16" viewBox="0 0 18 16"><path d="M2 8h13M10 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </button>
    </div>
    <div className="cp-desktop" role="img" aria-label="Modern’s light design with today’s verses and references ready for review"><Review/></div>
  </section>
}
