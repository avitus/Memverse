import React, { useEffect, useRef, useState } from 'react';
import { addVerse, createVerse, lookupVerse, popularVerses, savePreference, verseKey } from './api';

function VerseCard({ verse, owned, busy, labels, onAdd }) {
  return <article className="onboarding-verse">
    <h3>{verse.ref}</h3><p>{verse.text}</p>
    {owned.has(verse.key) ? <span>{labels.inCollection}</span> :
      <button type="button" disabled={busy} onClick={() => onAdd(verse)} aria-label={`${labels.add} ${verse.ref}`}>{labels.add}</button>}
  </article>;
}

function VersePicker({ config, translation, owned, markOwned, back }) {
  const labels = config.labels;
  const [popular, setPopular] = useState(null);
  const [popularRetry, setPopularRetry] = useState(0);
  const [query, setQuery] = useState('');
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
      await addVerse(verse.id);
      if (!mounted.current) return;
      markOwned(verse.key);
      setMessage(`${verse.ref} · ${labels.inCollection}`);
    } catch {
      if (mounted.current) setError(labels.saveError);
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  const shownVerse = created || current?.verse;
  return <>
    <div className="onboarding-actions"><button type="button" disabled={busy} onClick={back}>{labels.back}</button>
      <span>{translation}</span></div>
    <p className="onboarding-progress" role="status">{labels.saved}: <strong>{owned.size}</strong> · {labels.target}</p>
    {owned.size >= 5 && <a className="onboarding-start" href={config.practiceUrl}>{labels.start} →</a>}
    <p role="status">{busy ? labels.saving : message}</p>
    {error && <p role="alert">{error}</p>}
    <div className="onboarding-verses">
      <section aria-labelledby="onboarding-search-title">
        <h3 id="onboarding-search-title">{labels.find}</h3>
        <form onSubmit={event => event.preventDefault()}>
          <label htmlFor="onboarding-reference">{labels.reference}</label>
          <input id="onboarding-reference" value={query} disabled={busy} autoComplete="off" list="onboarding-books"
            aria-describedby="onboarding-reference-help" onChange={event => {
              setQuery(event.target.value); setCreated(null); setText(''); setError('');
            }} onCompositionStart={() => setComposing(true)} onCompositionEnd={() => setComposing(false)} />
          <datalist id="onboarding-books">{config.books.map(book => <option key={book} value={book} />)}</datalist>
          <p id="onboarding-reference-help">{labels.referenceHelp}</p>
        </form>
        {term && !composing && !ref && <p role="status">{labels.invalidReference}</p>}
        {ref && !current && <p role="status">{labels.searching}</p>}
        {current?.error && <p role="alert">{labels.lookupError} <button type="button" onClick={() => setLookupRetry(value => value + 1)}>{labels.retry}</button></p>}
        {shownVerse && !composing && <VerseCard verse={shownVerse} owned={owned} busy={busy} labels={labels} onAdd={save} />}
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
            {popular.verses.map(verse => <VerseCard key={verse.id} verse={verse} owned={owned} busy={busy} labels={labels} onAdd={save} />)}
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
  const [owned, setOwned] = useState(() => new Set(config.owned));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const locked = useRef(false);
  const mounted = useRef(false);
  const heading = useRef(null);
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
    <header className="heritage-page-heading"><h1>{labels.title}</h1><a href={config.collectionUrl}>{labels.collection} →</a></header>
    <p>{labels.introduction}</p>
    <ol className="onboarding-steps" aria-label={labels.steps}>{titles.map((title, index) =>
      <li key={title} aria-current={step === index + 1 ? 'step' : undefined}>{index + 1}. {title}</li>)}</ol>
    <h2 ref={heading} tabIndex={-1}>{titles[step - 1]}</h2>
    {step < 3 ? <form onSubmit={advance}>
      {step === 1 ? <><label htmlFor="onboarding-translation">{labels.translation}</label>
        <select id="onboarding-translation" value={translation} disabled={busy} onChange={event => setTranslation(event.target.value)}>
          {Object.entries(config.translations).map(([group, options]) => <optgroup key={group} label={group}>
            {options.map(([name, code]) => <option key={code} value={code}>{name}</option>)}
          </optgroup>)}
        </select></> : <><label htmlFor="onboarding-minutes">{labels.minutes}</label>
          <select id="onboarding-minutes" value={minutes} disabled={busy} onChange={event => setMinutes(Number(event.target.value))}>
            {[5, 10, 20].map(value => <option key={value} value={value}>{value}</option>)}
          </select></>}
      <p role="status">{busy ? labels.saving : ''}</p>
      {error && <p role="alert">{error}</p>}
      <div className="onboarding-actions">
        {step === 2 && <button type="button" disabled={busy} onClick={() => { setError(''); setStep(1); }}>{labels.back}</button>}
        <button type="submit" disabled={busy}>{labels.continue}</button>
      </div>
    </form> : <VersePicker config={config} translation={translation} owned={owned}
      markOwned={key => setOwned(previous => new Set([...previous, key]))} back={() => setStep(2)} />}
  </main>;
}
