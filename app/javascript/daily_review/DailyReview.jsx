import React, { useEffect, useRef, useState } from 'react';

async function readJSON(path, params, signal) {
  const url = new URL(path, window.location.origin);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store',
    headers: { Accept: 'application/json' }, signal });
  if (!response.ok || response.redirected) throw new Error('Request failed');
  return response.json();
}

export function DailyReview({ config, compare, navigate = url => window.location.assign(url) }) {
  const labels = config.labels;
  const [current, setCurrent] = useState(config.current);
  const [prior, setPrior] = useState(config.prior);
  const [guess, setGuess] = useState(config.guess || '');
  const [revealed, setRevealed] = useState(false);
  const [prompts, setPrompts] = useState(true);
  const [phase, setPhase] = useState('ready');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [upcoming, setUpcoming] = useState(config.upcoming);
  const [queueError, setQueueError] = useState(false);
  const [queueVersion, setQueueVersion] = useState(0);
  const [reviewed, setReviewed] = useState(0);
  const input = useRef(null);
  const locked = useRef(false);
  const plusPressed = useRef(false);
  const mounted = useRef(false);
  const actionRequest = useRef(null);
  const feedback = compare(current, guess);
  const hasMnemonic = Boolean(current.mnemonic && current.mnemonic !== '-');
  const disabled = phase !== 'ready';
  const queue = upcoming.filter(verse => verse.id !== current.id);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; actionRequest.current?.abort(); };
  }, []);

  useEffect(() => {
    input.current?.focus();
  }, [current.id]);

  useEffect(() => {
    if (feedback.correct) setRevealed(false);
  }, [feedback.correct]);

  useEffect(() => {
    if (queueVersion === 0) return;
    const request = new AbortController();
    setQueueError(false);
    readJSON(config.upcomingUrl, { mv_id: current.id }, request.signal).then(data => {
      if (!Array.isArray(data)) throw new Error('Invalid queue');
      if (!request.signal.aborted) setUpcoming(data);
    }).catch(() => { if (!request.signal.aborted) setQueueError(true); });
    return () => request.abort();
  }, [queueVersion, current.id, config.upcomingUrl]);

  async function advance(quality) {
    if (locked.current || (quality == null && !current.skippable)) return;
    locked.current = true;
    setPhase('loading');
    setError('');
    setMessage('');
    const request = new AbortController();
    actionRequest.current = request;
    let mutationStarted = false;
    try {
      // Stage before saving: Rails chooses the next verse using the current schedule.
      const next = await readJSON(config.nextUrl, { mv: current.id }, request.signal);
      if (typeof next.finished !== 'boolean' || (!next.finished && !next.mv?.id)) throw new Error('Invalid next verse');
      const verse = quality == null ? next.mv_skip : next.mv;
      const context = quality == null ? next.prior_mv_skip : next.prior_mv;
      if (quality != null) {
        mutationStarted = true;
        setPhase('saving');
        const result = await readJSON(config.rateUrl, { mv: current.id, q: quality }, request.signal);
        if (!Object.prototype.hasOwnProperty.call(result, 'msg')) throw new Error('Invalid rating response');
        if (!mounted.current) return;
        setMessage(result.msg || '');
        setReviewed(count => count + 1);
      }
      if (next.finished || !verse) {
        mutationStarted = true;
        setPhase('finishing');
        const result = await readJSON(config.finishUrl, { user_id: config.userId }, request.signal);
        if (result.saved !== true) throw new Error('Progress was not saved');
        if (mounted.current) navigate(config.progressUrl);
        return;
      }
      if (!mounted.current) return;
      setUpcoming(items => items.filter(item => item.id !== current.id && item.id !== verse.id));
      setCurrent(verse);
      setPrior(context);
      setGuess('');
      setRevealed(false);
      setPrompts(true);
      setQueueVersion(version => version + 1);
      setPhase('ready');
      locked.current = false;
    } catch {
      if (!mounted.current) return;
      // A lost response may still have saved the rating. Never automatically submit it again.
      setError(mutationStarted ? labels.saveError : labels.nextError);
      setPhase(mutationStarted ? 'blocked' : 'ready');
      locked.current = mutationStarted;
    }
  }

  useEffect(() => {
    function keydown(event) {
      if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.shiftKey && ['Equal', 'NumpadAdd'].includes(event.code)) {
        plusPressed.current = true;
        event.preventDefault();
        return;
      }
      if (!event.shiftKey || !plusPressed.current || event.repeat) return;
      const rating = /^Digit([1-5])$/.exec(event.code);
      if (rating) {
        event.preventDefault();
        plusPressed.current = false;
        advance(Number(rating[1]));
      } else if (event.code === 'KeyV') {
        event.preventDefault();
        if (!disabled && !feedback.correct) setRevealed(value => !value);
      } else if (['KeyP', 'KeyH'].includes(event.code)) {
        event.preventDefault();
        if (!disabled) setPrompts(value => !value);
      } else if (event.code === 'Period') {
        event.preventDefault();
        plusPressed.current = false;
        if (current.skippable) advance(null);
        else setMessage(labels.cannotSkip);
      }
    }
    function keyup(event) {
      if (['ShiftLeft', 'ShiftRight', 'Equal', 'NumpadAdd'].includes(event.code)) plusPressed.current = false;
    }
    function reset() { plusPressed.current = false; }
    document.addEventListener('keydown', keydown);
    document.addEventListener('keyup', keyup);
    window.addEventListener('blur', reset);
    return () => {
      document.removeEventListener('keydown', keydown);
      document.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', reset);
    };
  });

  return <main className="daily-review">
    <header className="daily-review-heading">
      <div><span className="heritage-eyebrow">{labels.title}</span>
        <h1>{current.ref} <small>[{current.tl}]</small></h1></div>
      <a href="#daily-review-help">{labels.help}</a>
    </header>
    <p className="daily-review-status" role="status">{message || (phase === 'loading' ? labels.loading :
      phase === 'saving' ? labels.saving : phase === 'finishing' ? labels.finishing : '')}</p>
    {error && <div role="alert" className="daily-review-error"><p>{error}</p>
      {phase === 'blocked' && <a href={config.reloadUrl}>{labels.reload}</a>}</div>}
    <div className="daily-review-columns">
      <section aria-label={labels.verse}>
        <div className="daily-review-tools">
          {!feedback.correct && <button type="button" disabled={disabled} aria-expanded={revealed}
            aria-controls="daily-review-answer" onClick={() => setRevealed(value => !value)}>{revealed ? labels.hideVerse : labels.showVerse}</button>}
          {hasMnemonic && <button type="button" disabled={disabled} aria-expanded={prompts}
            aria-controls="daily-review-prompts" onClick={() => setPrompts(value => !value)}>{prompts ? labels.hidePrompts : labels.showPrompts}</button>}
        </div>
        {hasMnemonic && <p id="daily-review-prompts" hidden={!prompts}>{current.mnemonic}</p>}
        <label htmlFor="daily-review-guess">{labels.typeVerse}</label>
        <textarea id="daily-review-guess" ref={input} value={guess} disabled={disabled}
          autoComplete="off" autoCapitalize="off" spellCheck={false} onChange={event => setGuess(event.target.value)} />
        <fieldset disabled={disabled} className="daily-review-ratings"><legend>{labels.rate}</legend>
          <div>{labels.ratings.map((description, index) => <button type="button" key={index}
            title={description} aria-label={`${index + 1}: ${description}`} onClick={() => advance(index + 1)}>{index + 1}</button>)}</div>
          {current.skippable && <button type="button" onClick={() => advance(null)}>{labels.skip} {current.skippable} →</button>}
        </fieldset>
      </section>
      <section className="daily-review-feedback" aria-labelledby="daily-review-feedback-heading">
        <h2 id="daily-review-feedback-heading">{labels.feedback}</h2>
        {prior && <p className="daily-review-prior"><sup>{prior.versenum}</sup> {prior.text}</p>}
        <p id="daily-review-answer" hidden={!revealed}>{prior && <sup>{current.versenum} </sup>}{current.text}</p>
        {!revealed && (!current.feedback || guess.trim()) && <p className="daily-review-comparison">{current.feedback ? feedback.feedtext : labels.feedbackDisabled}</p>}
        <p role="status" className="daily-review-correct">{feedback.correct ? labels.correct : ''}</p>
      </section>
    </div>
    <aside className="daily-review-queue" aria-labelledby="daily-review-queue-heading">
      <h2 id="daily-review-queue-heading">{labels.upcoming}</h2>
      <p>{labels.reviewed}: {reviewed}</p>
      {queueError ? <div role="alert"><p>{labels.queueError}</p>
        <button type="button" onClick={() => setQueueVersion(version => version + 1)}>{labels.retry}</button></div> :
        <ul>{queue.slice(0, 14).map(verse => <li key={verse.id}>{verse.ref}</li>)}
          {queue.length > 14 && <li>{labels.more}: {queue.length - 14}</li>}
          {queue.length === 0 && <li>{labels.none}</li>}</ul>}
    </aside>
  </main>;
}
