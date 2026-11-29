import React, { useEffect, useRef, useState } from 'react';
import { LearningRound } from './LearningRound';
import { searchMemoryVerses } from './search';

export function Learn({ config, tokensFor, matches, search = searchMemoryVerses }) {
  const labels = config.labels;
  const [query, setQuery] = useState(config.query || '');
  const [composing, setComposing] = useState(false);
  const [response, setResponse] = useState(null);
  const [retry, setRetry] = useState(0);
  const [page, setPage] = useState(0);
  const [practice, setPractice] = useState({ current: null, queue: [], level: 0, round: 0 });
  const [message, setMessage] = useState('');
  const heading = useRef(null);
  const term = query.trim();
  const searchKey = JSON.stringify([term, retry]);
  const result = !composing && response?.key === searchKey ? response : null;
  const { current, queue, level, round } = practice;
  const selected = new Set([current?.id, ...queue.map(verse => verse.id)]);
  useEffect(() => {
    if (!term || composing) return;
    const request = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const verses = await search(term, config.urls, request.signal);
        if (!request.signal.aborted) setResponse({ key: searchKey, verses });
      } catch {
        if (!request.signal.aborted) setResponse({ key: searchKey, error: true });
      }
    }, 200);
    return () => { clearTimeout(timer); request.abort(); };
  }, [term, composing, searchKey, config.urls, search]);

  useEffect(() => { if (current) heading.current?.focus({ preventScroll: true }); }, [current?.id]);

  function add(verse) {
    setPractice(previous => {
      if (previous.current?.id === verse.id || previous.queue.some(item => item.id === verse.id)) return previous;
      return previous.current ? { ...previous, queue: [...previous.queue, verse] }
        : { current: verse, queue: [], level: 0, round: 0 };
    });
  }

  function changeLevel(change, complete = false) {
    setPractice(previous => ({ ...previous, level: Math.max(0, Math.min(10, previous.level + change)), round: previous.round + 1 }));
    setMessage(complete ? (level === 10 ? labels.repeat : labels.levelComplete) : '');
  }

  const pages = Math.ceil((result?.verses?.length || 0) / 7);
  return <main className="learn-page">
    <header className="heritage-page-heading"><h1>{labels.title}</h1><a href={config.addUrl}>{labels.addVerses} →</a></header>
    <p>{labels.introduction}</p>
    <div className="learn-layout">
      <section className="learn-search" aria-labelledby="learn-search-heading">
        <h2 id="learn-search-heading">{labels.find}</h2>
        <form role="search" onSubmit={event => event.preventDefault()}>
          <label htmlFor="learn-query">{labels.query}</label>
          <input id="learn-query" type="search" value={query} placeholder={labels.placeholder} autoComplete="off"
            onChange={event => { setQuery(event.target.value); setPage(0); }}
            onCompositionStart={() => setComposing(true)} onCompositionEnd={() => setComposing(false)} />
        </form>
        <p role="status">{term && !composing && !result ? labels.searching : ''}</p>
        {result?.error && <p role="alert">{labels.searchError} <button type="button" onClick={() => { setRetry(value => value + 1); setPage(0); }}>{labels.retry}</button></p>}
        {result?.verses && <>
          <ul className="learn-results">{result.verses.slice(page * 7, page * 7 + 7).map(verse => <li key={verse.id}>
            <h3>{verse.ref} <small>[{verse.tl}]</small></h3><p>{verse.text.slice(0, 90)}{verse.text.length > 90 ? '…' : ''}</p>
            <button type="button" disabled={selected.has(verse.id)} onClick={() => add(verse)}
              aria-label={`${labels.select} ${verse.ref} [${verse.tl}]`}>{selected.has(verse.id) ? labels.selected : labels.select}</button>
          </li>)}</ul>
          {result.verses.length === 0 && <p role="status">{labels.noResults} <a href={config.addUrl}>{labels.addVerses}</a></p>}
          {pages > 1 && <nav aria-label={labels.resultsPages} className="learn-pagination">
            <button type="button" disabled={page === 0} onClick={() => setPage(value => value - 1)}>{labels.previous}</button>
            <span>{page + 1} / {pages}</span>
            <button type="button" disabled={page + 1 >= pages} onClick={() => setPage(value => value + 1)}>{labels.next}</button>
          </nav>}
        </>}
      </section>
      <section className="learn-practice" aria-label={labels.practice}>
        {current ? <>
          <h2 ref={heading} tabIndex={-1}>{current.ref} <small>[{current.tl}]</small></h2>
          <p className="learn-mnemonic">{current.mnemonic && current.mnemonic !== '-' ? current.mnemonic : ''}</p>
          <p id="learn-word-help">{labels.wordHelp}</p>
          {level === 0 ? <p className="learn-exercise">{current.text}</p> :
            <LearningRound key={`${current.id}:${level}:${round}`} tokens={tokensFor(current.text, level * 10)}
              matches={matches} labels={labels} onComplete={() => changeLevel(1, true)} />}
          <div className="learn-level-controls">
            <button type="button" disabled={level === 0} onClick={() => changeLevel(-1)}>{labels.easier}</button>
            <span role="status">{labels.level} {level} / 10</span>
            <button type="button" disabled={level === 10} onClick={() => changeLevel(1)}>{labels.harder}</button>
          </div>
          <p role="status">{message}</p>
          <button type="button" disabled={queue.length === 0} onClick={() => {
            setPractice(previous => previous.queue.length ? { current: previous.queue[0], queue: previous.queue.slice(1), level: 0, round: 0 } : previous);
            setMessage('');
          }}>{labels.nextVerse} →</button>
        </> : <p>{labels.empty}</p>}
        <aside className="learn-queue"><h2>{labels.practiceList}</h2>
          {queue.length ? <ol>{queue.map(verse => <li key={verse.id}><span>{verse.ref} [{verse.tl}]</span>
            <button type="button" aria-label={`${labels.remove} ${verse.ref} [${verse.tl}]`}
              onClick={() => setPractice(previous => ({ ...previous, queue: previous.queue.filter(item => item.id !== verse.id) }))}>{labels.remove}</button>
          </li>)}</ol> : <p>{labels.queueEmpty}</p>}
        </aside>
      </section>
    </div>
  </main>;
}
