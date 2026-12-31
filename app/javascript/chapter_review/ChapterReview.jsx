import React, { useEffect, useRef, useState } from 'react';

export function ChapterReview({ config, compare }) {
  const labels = config.labels;
  if (!config.verses) return <main className="chapter-review">
    <span className="heritage-eyebrow">{labels.title}</span><h1>{config.chapters.length ? labels.choose : labels.emptyTitle}</h1>
    <p>{config.chapters.length ? labels.introduction : labels.empty}</p>
    {config.chapters.length ? <ul className="chapter-review-choices">{config.chapters.map(chapter =>
      <li key={chapter.url}><a href={chapter.url}><strong>{chapter.reference}</strong><span>{chapter.status}</span></a></li>
    )}</ul> : <a href={config.addUrl}>{labels.add}</a>}
  </main>;
  return <ChapterSession config={config} compare={compare} />;
}

function ChapterSession({ config, compare }) {
  const { labels, verses } = config;
  const [index, setIndex] = useState(0);
  const [guess, setGuess] = useState(config.guess || '');
  const [comparedGuess, setComparedGuess] = useState(config.guess || '');
  const [composing, setComposing] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [phase, setPhase] = useState('ready');
  const [message, setMessage] = useState('');
  const locked = useRef(false);
  const mounted = useRef(false);
  const input = useRef(null);
  const completion = useRef(null);
  const current = verses[index];
  const finished = index >= verses.length;
  const disabled = phase !== 'ready' || composing;
  const feedback = current && comparedGuess.trim() ? compare(current.text, comparedGuess) : null;
  const visible = verses.slice(0, index + (revealed && !finished ? 1 : 0));

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    if (finished) completion.current?.focus(); else input.current?.focus();
  }, [index]);

  async function rate(quality) {
    if (locked.current || composing || !current) return;
    locked.current = true; setPhase('saving'); setMessage('');
    try {
      const url = new URL(config.rateUrl, window.location.href);
      url.searchParams.set('mv', current.id); url.searchParams.set('q', quality);
      const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } });
      if (!response.ok || response.redirected) throw new Error('Rating not confirmed');
      const result = await response.json();
      if (!result || !Object.prototype.hasOwnProperty.call(result, 'msg') ||
          (result.msg !== null && typeof result.msg !== 'string')) throw new Error('Invalid rating response');
      if (!mounted.current) return;
      setMessage(result.msg || '');
      setIndex(value => value + 1); setGuess(''); setComparedGuess(''); setRevealed(false);
      setPhase('ready'); locked.current = false;
    } catch {
      // This endpoint is not idempotent: a lost response may already have saved.
      if (mounted.current) setPhase('blocked');
    }
  }

  return <main className="chapter-review daily-review">
    <header className="daily-review-heading">
      <div><span className="heritage-eyebrow">{labels.title}</span>
        <h1>{config.reference}{current ? `:${current.number}` : ''} <small>[{verses[0]?.translation}]</small></h1></div>
      <a href={config.chaptersUrl}>{labels.chooseAnother}</a>
    </header>
    <p role="status" className="daily-review-status">{phase === 'saving' ? labels.saving : message}</p>
    {phase === 'blocked' && <div role="alert" className="daily-review-error"><p>{labels.saveError}</p>
      <a href={config.reloadUrl}>{labels.reload}</a></div>}
    {finished ? <section>
      <h2 ref={completion} tabIndex={-1}>{labels.complete}</h2>
      <p>{labels.completedCount}: {verses.length}</p>
      <a href={config.progressUrl}>{labels.progress}</a>
    </section> : <div className="daily-review-columns">
      <section aria-label={labels.practice}>
        <div className="daily-review-tools"><button type="button" disabled={disabled} aria-expanded={revealed}
          aria-controls="chapter-review-text" onClick={() => setRevealed(value => !value)}>{revealed ? labels.hideVerse : labels.showVerse}</button></div>
        <label htmlFor="chapter-review-guess">{labels.typeVerse}</label>
        <textarea id="chapter-review-guess" ref={input} value={guess} disabled={phase !== 'ready'}
          autoComplete="off" autoCapitalize="off" spellCheck={false}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={event => { setComposing(false); setComparedGuess(event.currentTarget.value); }}
          onChange={event => {
            setGuess(event.target.value);
            if (!composing && !event.nativeEvent.isComposing) setComparedGuess(event.target.value);
          }} />
        <fieldset disabled={disabled} className="daily-review-ratings"><legend>{labels.rate}</legend>
          <div>{labels.ratings.map((label, offset) => <button type="button" key={offset} title={label}
            aria-label={`${offset + 1}: ${label}`} onClick={() => rate(offset + 1)}>{offset + 1}</button>)}</div>
        </fieldset>
      </section>
      <section className="daily-review-feedback" aria-labelledby="chapter-review-feedback-heading">
        <h2 id="chapter-review-feedback-heading">{labels.feedback}</h2>
        {feedback && <p className="chapter-review-comparison">{feedback.feedtext}</p>}
        <p role="status" className="daily-review-correct">{feedback?.correct ? labels.correct : ''}</p>
      </section>
    </div>}
    <section className="chapter-review-context" aria-labelledby={finished ? undefined : 'chapter-review-context-heading'}>
      {!finished && <>
        <h2 id="chapter-review-context-heading">{config.reference}</h2>
        <p>{labels.completedCount}: {index} / {verses.length}</p>
      </>}
      <div id="chapter-review-text">{visible.map(verse => <p key={verse.id} data-verse-id={verse.id}>
        <sup>{verse.number}</sup> {verse.text}</p>)}</div>
    </section>
  </main>;
}
