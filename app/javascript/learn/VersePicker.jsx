import React, { useEffect, useState } from 'react';
import { Button, Icon } from './Controls';

export function VersePicker({ config, search, list, add, choose, remove }) {
  const { labels } = config;
  const action = list.length ? labels.add : labels.select;
  const selected = new Map(list.map((verse, index) => [verse.id, index === 0 ? labels.current : labels.queued]));
  const [query, setQuery] = useState(list.length ? '' : config.query || '');
  const [composing, setComposing] = useState(false);
  const [response, setResponse] = useState(null);
  const [retry, setRetry] = useState(0);
  const [page, setPage] = useState(0);
  const term = query.trim();
  const searchKey = JSON.stringify([term, retry]);
  const result = !composing && response?.key === searchKey ? response : null;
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

  const pages = Math.ceil((result?.verses?.length || 0) / 7);
  return <section className="learn-search" aria-label={labels.find}>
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
        <h3><button type="button" className="ref" onClick={() => choose(verse)}>{verse.ref} <small>{verse.tl}</small></button></h3><p>{verse.text.slice(0, 90)}{verse.text.length > 90 ? '…' : ''}</p>
        <button type="button" disabled={selected.has(verse.id)} onClick={() => add(verse)}
          aria-label={`${selected.get(verse.id) || action} ${verse.ref} [${verse.tl}]`}>{selected.get(verse.id) || action}</button>
      </li>)}</ul>
      {result.verses.length === 0 && <p role="status">{labels.noResults} <a href={config.addUrl}>{labels.addVerses}</a></p>}
      {pages > 1 && <nav aria-label={labels.resultsPages} className="learn-pagination">
        <button type="button" disabled={page === 0} onClick={() => setPage(value => value - 1)}>{labels.previous}</button>
        <span>{page + 1} / {pages}</span>
        <button type="button" disabled={page + 1 >= pages} onClick={() => setPage(value => value + 1)}>{labels.next}</button>
      </nav>}
    </>}
    {!term && list.length > 0 && <ol className="learn-queue">
      {list.map((verse, index) => <li key={verse.id}>
        <button type="button" className="ref" onClick={() => choose(verse)}>{verse.ref} <small>{verse.tl}</small>
          {index === 0 ? <small>{labels.current}</small> : verse.retry && <small>{labels.again}</small>}
        </button>
        {index > 0 && <Button variant="quiet" aria-label={`${labels.remove} ${verse.ref} [${verse.tl}]`}
          onClick={() => remove(verse)}><Icon i="close" /></Button>}
      </li>)}
    </ol>}
    {!term && <a href={config.addUrl}>{labels.addVerses} →</a>}
  </section>;
}
