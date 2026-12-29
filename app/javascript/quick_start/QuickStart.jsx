import React, { useEffect, useRef, useState } from 'react';
import { addVerse, createVerse, lookupVerse, popularVerses, savePreference, verseKey } from './api';

function OpenBible() {
  return <svg className="onboarding-book" viewBox="0 0 260 116" fill="none" aria-hidden="true"
    stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <g stroke="var(--mv-action)">
      <path d="M130 24V4m-12 22-5-15m-6 20L96 16m46 10 5-15m6 20 11-15" />
      <path d="m73 32 1.8-5.4L80 25l-5.2-1.6L73 18l-1.7 5.4L66 25l5.3 1.6Z" />
      <path d="m188 23 1-4 4-1-4-1-1-4-1 4-4 1 4 1Z" />
    </g>
    <path d="M6 97h65m115 0h68M38 103h53m70 0h56M28 103h4m190 0h8" opacity=".4" />
    <path d="M130 51Q101 32 48 42L21 93Q78 90 118 101q12 11 24 0 38-11 97-8l-27-51Q159 32 130 51Z" fill="var(--mv-bg)" />
    <path d="M130 50Q98 31 52 40L28 87Q82 83 130 98q44-15 102-11l-24-47q-46-9-78 10Z" />
    <path d="M130 47Q97 27 57 37L35 81q52-8 95 14 43-22 95-14l-22-44q-40-10-73 10Z" fill="var(--mv-surface)" />
    <path d="M130 47v48M35 81l-7 6m197-6 7 6" />
    <g opacity=".6" strokeWidth="1">
      {[0,1,2,3,4,5].map(i => <path key={i} d={`M${65 - 2.5*i} ${43 + 5*i} Q91 ${39 + 5*i} 119 ${49 + 6*i} M141 ${49 + 6*i} Q169 ${39 + 5*i} ${195 + 2.5*i} ${43 + 5*i}`} />)}
    </g>
    <path d="M162 39q7 31 11 74l8-9 9 4-16-71Z" stroke="var(--mv-action)" fill="var(--mv-action)" />
  </svg>;
}

function VerseCard({ verse, translation, owned, busy, labels, onAdd }) {
  return <article className="onboarding-verse">
    <h3>{verse.ref}</h3><p>{verse.text}</p>
    {owned.has(verse.key) ? <span>{owned.get(verse.key) === translation ? labels.inCollection : labels.otherTranslation}</span> :
      <button type="button" disabled={busy} onClick={() => onAdd(verse)} aria-label={`${labels.add} ${verse.ref}`}>{labels.add}</button>}
  </article>;
}

function VersePicker({ config, translation, owned, markOwned, back }) {
  const labels = config.labels;
  const [popular, setPopular] = useState(null);
  const [popularRetry, setPopularRetry] = useState(0);
  const [query, setQuery] = useState('');
  const [leftField, setLeftField] = useState(false);
  const [composing, setComposing] = useState(false);
  const [result, setResult] = useState(null);
  const [lookupRetry, setLookupRetry] = useState(0);
  const [text, setText] = useState('');
  const [created, setCreated] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const locked = useRef(false);
  const mounted = useRef(false);
  const term = query.trim();
  const ref = !composing && window.parseVerseRef(term);
  const invalid = leftField && !composing && !!term && !ref;
  const searchKey = JSON.stringify([term, translation, lookupRetry]);
  const current = !composing && result?.key === searchKey ? result : null;

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    const controller = new AbortController();
    setPopular(null);
    popularVerses(translation, controller.signal).then(verses => {
      if (!controller.signal.aborted) setPopular({ verses });
    }).catch(() => { if (!controller.signal.aborted) setPopular({ error: true }); });
    return () => controller.abort();
  }, [translation, popularRetry]);

  useEffect(() => {
    if (!ref) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const verse = await lookupVerse(ref, translation, controller.signal);
        if (!controller.signal.aborted) setResult({ key: searchKey, verse });
      } catch {
        if (!controller.signal.aborted) setResult({ key: searchKey, error: true });
      }
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [searchKey, composing]);

  async function save(verse) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (!verse) {
        if (!ref || !text.trim() || !current || current.error || current.verse !== null) return;
        const data = await createVerse(ref, translation, text);
        if (!mounted.current) return;
        verse = { ...data, ref: `${data.book === 'Psalms' ? 'Psalm' : data.book} ${data.chapter}:${data.versenum}` };
        verse.key = verseKey(verse);
        setCreated(verse);
      }
      const outcome = await addVerse(verse.id);
      if (!mounted.current) return;
      const other = outcome === 'Added in another translation';
      markOwned(verse.key, other ? null : translation);
      setMessage(`${verse.ref} · ${other ? labels.otherTranslation : labels.inCollection}`);
    } catch {
      if (mounted.current) setError(labels.saveError);
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  const shownVerse = created || current?.verse;
  return <>
    <div className="onboarding-toolbar">
      <button type="button" disabled={busy} onClick={back}>{labels.back}</button>
      <span className="onboarding-version">{translation}</span>
      <p className="onboarding-progress" role="status">{labels.saved}: <strong>{owned.size}</strong>{owned.size < 5 && <> · {labels.target}</>}</p>
      {owned.size >= 5 && <a className="onboarding-start" href={config.practiceUrl}>{labels.start} →</a>}
    </div>
    <p role="status" className={busy ? undefined : 'onboarding-announcement'}>{busy ? labels.saving : message}</p>
    {error && <p role="alert">{error}</p>}
    <div className="onboarding-verses">
      <section aria-labelledby="onboarding-search-title">
        <h3 id="onboarding-search-title">{labels.find}</h3>
        <form onSubmit={event => event.preventDefault()}>
          <label htmlFor="onboarding-reference">{labels.reference}</label>
          <input id="onboarding-reference" value={query} disabled={busy} autoComplete="off" list="onboarding-books"
            aria-describedby="onboarding-reference-help" aria-invalid={invalid}
            onBlur={() => setLeftField(true)} onChange={event => {
              setLeftField(false); setMessage('');
              setQuery(event.target.value); setCreated(null); setText(''); setError('');
            }} onCompositionStart={() => { setComposing(true); setLeftField(false); }} onCompositionEnd={() => setComposing(false)} />
          <datalist id="onboarding-books">{config.books.map(book => <option key={book} value={book} />)}</datalist>
          <p id="onboarding-reference-help" aria-live="polite">{invalid ? labels.invalidReference : labels.referenceHelp}</p>
        </form>
        {ref && !current && <p role="status">{labels.searching}</p>}
        {current?.error && <p role="alert">{labels.lookupError} <button type="button" onClick={() => setLookupRetry(value => value + 1)}>{labels.retry}</button></p>}
        {shownVerse && !composing && <VerseCard translation={translation} verse={shownVerse} owned={owned} busy={busy} labels={labels} onAdd={save} />}
        {current && !current.error && current.verse === null && !created && <form onSubmit={event => { event.preventDefault(); save(); }}>
          <p>{labels.missing}</p><label htmlFor="onboarding-text">{labels.verseText}</label>
          <textarea id="onboarding-text" value={text} required rows={5} disabled={busy} onChange={event => setText(event.target.value)} />
          <button type="submit" disabled={busy || !text.trim()}>{labels.create}</button>
        </form>}
      </section>
      <section aria-labelledby="onboarding-popular-title">
        <h3 id="onboarding-popular-title">{labels.popular}</h3>
        {!popular ? <p role="status">{labels.loadingPopular}</p> : popular.error ?
          <p role="alert">{labels.popularError} <button type="button" onClick={() => setPopularRetry(value => value + 1)}>{labels.retry}</button></p> :
          popular.verses.length === 0 ? <p>{labels.noPopular}</p> :
          <div className="onboarding-popular" tabIndex={0} role="region" aria-labelledby="onboarding-popular-title">
            {popular.verses.map(verse => <VerseCard translation={translation} key={verse.id} verse={verse} owned={owned} busy={busy} labels={labels} onAdd={save} />)}
          </div>}
      </section>
    </div>
  </>;
}

export function QuickStart({ config }) {
  const labels = config.labels;
  const [step, setStep] = useState(1);
  const [translation, setTranslation] = useState(config.translation);
  const [minutes, setMinutes] = useState([5, 10, 20].includes(config.minutes) ? config.minutes : 5);
  const [owned, setOwned] = useState(() => new Map(config.owned));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const locked = useRef(false);
  const mounted = useRef(false);
  const heading = useRef(null);
  const translationName = Object.values(config.translations).flat().find(([, code]) => code === translation)?.[0];
  const steps = [labels.translationNav, labels.timeNav, labels.versesNav];
  const titles = [labels.translationStep, labels.timeStep, labels.versesStep];
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { heading.current?.focus(); }, [step]);

  async function advance(event) {
    event.preventDefault();
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      await savePreference(step === 1 ? config.translationUrl + encodeURIComponent(translation) : config.timeUrl + minutes);
      if (mounted.current) setStep(value => value + 1);
    } catch {
      if (mounted.current) setError(labels.preferenceError);
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return <main className="onboarding">
    <header className="onboarding-header"><h1>{labels.title}</h1><a href={config.collectionUrl}>{labels.collection} →</a></header>
    <div className={step === 3 ? 'onboarding-panel onboarding-picker' : 'onboarding-panel'}>
      <div className="onboarding-rail">
        <ol className="onboarding-steps" aria-label={labels.steps}>
          {steps.map((title, index) => <li key={title} aria-current={step === index + 1 ? 'step' : undefined}
            className={index + 1 < step ? 'is-complete' : undefined}>
            <span className="onboarding-number">{index + 1}</span>
            <span>{title}</span>
          </li>)}
        </ol>
        {step < 3 && <OpenBible />}
      </div>
      <div className="onboarding-body">
        <h2 id="onboarding-title" ref={heading} tabIndex={-1}>{titles[step - 1]}</h2>
        {step < 3 ? <form onSubmit={advance} aria-labelledby="onboarding-title">
          {step === 1 ? <><label htmlFor="onboarding-translation">{labels.translation}</label>
            <div className="onboarding-choice">
              <span aria-hidden="true">{translationName || translation}</span>
              <select className="mv-select" id="onboarding-translation" value={translation} disabled={busy} onChange={event => setTranslation(event.target.value)}>
                {Object.entries(config.translations).map(([group, options]) => <optgroup key={group} label={group}>
                  {options.map(([name, code]) => <option key={code} value={code}>{name}</option>)}
                </optgroup>)}
              </select>
            </div></> : <><label htmlFor="onboarding-minutes">{labels.minutes}</label>
              <select className="mv-select" id="onboarding-minutes" value={minutes} disabled={busy} onChange={event => setMinutes(Number(event.target.value))}>
                {[5, 10, 20].map(value => <option key={value} value={value}>{value}</option>)}
              </select></>}
          <p role="status">{busy ? labels.saving : ''}</p>
          {error && <p role="alert">{error}</p>}
          <div className="onboarding-actions">
            {step === 2 && <button type="button" disabled={busy} onClick={() => { setError(''); setStep(1); }}>{labels.back}</button>}
            <button type="submit" disabled={busy}>{labels.continue}</button>
          </div>
        </form> : <VersePicker config={config} translation={translation} owned={owned}
          markOwned={(key, code) => setOwned(previous => new Map(previous).set(key, code))} back={() => setStep(2)} />}
      </div>
    </div>
  </main>;
}
