import React, { useEffect, useRef, useState } from 'react';
import { RecallDial } from './RecallDial';
import { nextGrade } from './scoring';

async function requestJSON(path, signal, csrf) {
  const response = await fetch(path, { method: csrf === undefined ? 'GET' : 'POST',
    credentials: 'same-origin', cache: 'no-store', signal,
    headers: { Accept: 'application/json', ...(csrf === undefined ? {} : { 'X-CSRF-Token': csrf }) } });
  if (!response.ok || response.redirected) throw new Error('Request failed');
  return response.json();
}

function PriorQuestions({ history, labels }) {
  return <section className="prior-questions" aria-labelledby="reference-history-heading">
    <header className="history-heading">
      <h2 id="reference-history-heading">{labels.history}</h2>
      <span>{history.length} {labels.answered}</span>
    </header>
    <ol className="reference-test-history" aria-labelledby="reference-history-heading" aria-live="polite" aria-relevant="additions" tabIndex={0}>
      {history.map(item => <li key={item.number}>
        <div className="attempt-heading">
          <span className="attempt-number" aria-label={labels.question + ' ' + item.number}>Q{item.number}</span>
          <strong>{item.reference}</strong>
          <span className="attempt-score" data-points={item.points}>{item.points}<small>/10</small></span>
        </div>
        <p className="attempt-answer">{labels.yourAnswer}: {item.answer || labels.noAnswer}</p>
        <p className="attempt-result">{labels.scores[item.points]}</p>
        {item.alternate && <p>{labels.alternate} {item.alternate}.</p>}
      </li>)}
    </ol>
  </section>;
}

export function ReferenceTest({ config, score, validReference }) {
  const labels = config.labels;
  const [question, setQuestion] = useState(null);
  const [number, setNumber] = useState(0);
  const [answer, setAnswer] = useState('');
  const [grade, setGrade] = useState(config.grade);
  const [history, setHistory] = useState([]);
  const [phase, setPhase] = useState('loading');
  const input = useRef(null);
  const mounted = useRef(false);
  const locked = useRef(true);
  const composing = useRef(false);
  const activeRequest = useRef(null);

  async function loadQuestion() {
    locked.current = true;
    setPhase('loading');
    setQuestion(null);
    activeRequest.current?.abort();
    const request = new AbortController();
    activeRequest.current = request;
    try {
      const data = await requestJSON(config.nextUrl, request.signal);
      if (!Number.isInteger(data?.due_refs) || data.due_refs < 0 ||
          !(data.mv === null || (Number.isInteger(data.mv?.id) && data.mv.id > 0 && typeof data.mv.text === 'string' && typeof data.mv.ref === 'string')) ||
          (data.alt_refs != null && (!Array.isArray(data.alt_refs) || data.alt_refs.some(ref => typeof ref !== 'string')))) {
        throw new Error('Invalid question');
      }
      if (!mounted.current || request.signal.aborted) return;
      setQuestion(data);
      setAnswer('');
      composing.current = false;
      if (data.mv) {
        setNumber(value => value + 1);
        setPhase('ready');
        locked.current = false;
      } else setPhase('empty');
    } catch {
      if (mounted.current && !request.signal.aborted) setPhase('loadError');
    }
  }

  useEffect(() => {
    mounted.current = true;
    loadQuestion();
    return () => { mounted.current = false; activeRequest.current?.abort(); };
  }, []);

  useEffect(() => { if (phase === 'ready') input.current?.focus(); }, [phase, number]);

  async function submit(event) {
    event.preventDefault();
    if (locked.current || composing.current || !question?.mv) return;
    locked.current = true;
    setPhase('saving');
    const request = new AbortController();
    activeRequest.current = request;
    try {
      const { points, alternate } = score(answer, question);
      const updatedGrade = nextGrade(grade, points);
      const saved = await requestJSON(`${config.scoreUrl}/${question.mv.id}/${points}.json`, request.signal, config.csrf);
      if (saved?.msg !== 'Score recorded') throw new Error('Score not confirmed');
      if (!mounted.current) return;
      const savedGrade = await requestJSON(`${config.gradeUrl}/${updatedGrade}.json`, request.signal, config.csrf);
      if (typeof savedGrade !== 'number' || savedGrade !== updatedGrade) throw new Error('Grade not confirmed');
      if (!mounted.current) return;
      setGrade(savedGrade);
      setHistory(previous => [{ number, reference: question.mv.ref, answer, points, alternate }, ...previous]);
      await loadQuestion();
    } catch {
      // Either write may have succeeded despite a lost response. Reload rather than repeat it.
      if (mounted.current) setPhase('blocked');
    }
  }

  return <main className="reference-test">
    <header className="heritage-page-heading"><h1>{labels.title}</h1><a href={config.progressUrl}>{labels.progress} →</a></header>
    <div className="reference-test-layout">
      <section className="reference-test-question" aria-labelledby="reference-question-heading">
        <h2 id="reference-question-heading">{labels.question} {number || '—'}</h2>
        <p role="status">{phase === 'loading' ? labels.loading : phase === 'saving' ? labels.saving : ''}</p>
        {phase === 'loadError' && <div role="alert"><p>{labels.loadError}</p>
          <button type="button" onClick={loadQuestion}>{labels.retry}</button></div>}
        {phase === 'blocked' && <div role="alert"><p>{labels.saveError}</p><a href={config.reloadUrl}>{labels.reload}</a></div>}
        {phase === 'empty' && <p>{labels.empty} {!config.allRefs && labels.firstOnly} <a href={config.addUrl}>{labels.add}</a></p>}
        {question?.mv && <>
          <blockquote className="reference-test-scripture">{question.mv.text}</blockquote>
          <form onSubmit={submit}>
            <label htmlFor="reference-answer">{labels.reference}</label>
            <input id="reference-answer" ref={input} value={answer} disabled={phase !== 'ready'} list="reference-books"
              autoComplete="off" aria-describedby="reference-format-help" data-valid={validReference(answer) || undefined}
              onChange={event => setAnswer(event.target.value)}
              onCompositionStart={() => { composing.current = true; }} onCompositionEnd={() => { composing.current = false; }}
              onKeyDown={event => { if (event.key === 'Enter' && (event.nativeEvent.isComposing || composing.current || event.keyCode === 229)) event.preventDefault(); }} />
            <datalist id="reference-books">{config.books.map(book => <option key={book} value={book} />)}</datalist>
            <p id="reference-format-help">{labels.formatHelp}</p>
            <button type="submit" disabled={phase !== 'ready'}>{labels.submit}</button>
          </form>
        </>}
      </section>
      <aside className="reference-session" aria-labelledby="reference-recall-heading">
        <div className="reference-test-summary">
          <div>
            <h2 id="reference-recall-heading">{labels.recall}</h2>
            <div className="recall-due"><strong>{question ? question.due_refs : '—'}</strong> {question?.due_refs === 1 ? labels.dueOne : labels.dueOther}</div>
          </div>
          <RecallDial grade={grade} label={labels.recall} />
          <p className="practice-note">{labels.weighting}</p>
          {question?.mv && question.due_refs === 0 && <p className="practice-note">{labels.extraPractice}</p>}
        </div>
        <PriorQuestions labels={labels} history={history} />
      </aside>
    </div>
  </main>;
}
