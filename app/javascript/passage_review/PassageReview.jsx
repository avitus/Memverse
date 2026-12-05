import React, { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { readJSON, saveRating, validatePassages, validateVerses } from './api';
import { arrangeRatings, focusVerse } from './layout';
import { ReviewTools } from './ReviewTools';
import { ReviewVerse } from './ReviewVerse';

const isDue = record => !record.rating.quality && window.mvDue(record);

export function PassageReview({ config, toolsHost, navigate }) {
  const labels = config.labels;
  const [queue, setQueue] = useState([]);
  const [active, setActive] = useState(null);
  const [records, setRecords] = useState(null);
  const [phase, setPhase] = useState('loadingQueue');
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [message, setMessage] = useState('');
  const [focus, setFocus] = useState(null);
  const [readingSize, setReadingSize] = useState('medium');
  const reader = useRef(null);
  const next = useRef(null);
  const mounted = useRef(false);
  const locked = useRef(false);
  const request = useRef(null);
  const remaining = records?.filter(isDue).length || 0;
  const total = records?.filter(record => isDue(record) || record.rating.quality).length || 0;

  function newRequest() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    return controller;
  }

  async function finish() {
    if (locked.current) return;
    locked.current = true;
    setPhase('finishing');
    const controller = newRequest();
    try {
      const result = await readJSON(config.saveProgressUrl, controller.signal);
      if (result?.saved !== true) throw new Error('Progress not confirmed');
      if (mounted.current && !controller.signal.aborted) navigate(config.progressUrl);
    } catch {
      if (mounted.current && !controller.signal.aborted) setPhase('progressError');
    } finally { locked.current = false; }
  }

  async function loadPassage(passage) {
    setActive(passage); setRecords(null); setMessage(''); setPhase('loadingPassage');
    const controller = newRequest();
    try {
      const data = validateVerses(await readJSON(`/passages/${passage.id}/memverses.json?passage_review=1`, controller.signal), passage.id);
      if (!mounted.current || controller.signal.aborted) return;
      setRecords(data); setPhase('ready');
      setFocus({ id: data.find(isDue)?.id });
    } catch {
      if (mounted.current && !controller.signal.aborted) setPhase('passageError');
    }
  }

  async function loadQueue() {
    setPhase('loadingQueue');
    const controller = newRequest();
    try {
      const data = validatePassages(await readJSON(config.dueUrl, controller.signal));
      if (!mounted.current || controller.signal.aborted) return;
      setQueue(data);
      if (data.length) await loadPassage(data[0]); else await finish();
    } catch {
      if (mounted.current && !controller.signal.aborted) setPhase('queueError');
    }
  }

  useEffect(() => {
    mounted.current = true; loadQueue();
    return () => { mounted.current = false; request.current?.abort(); };
  }, []);
  useLayoutEffect(() => {
    document.body.dataset.readingSize = readingSize;
    arrangeRatings(reader.current);
  }, [readingSize, records]);
  useEffect(() => {
    if (!reader.current || phase !== 'ready') return;
    const element = reader.current;
    const observer = new ResizeObserver(() => arrangeRatings(element));
    observer.observe(element);
    return () => observer.disconnect();
  }, [phase, active?.id]);
  useLayoutEffect(() => {
    if (!focus) return;
    if (focus.id) {
      const element = reader.current?.querySelector(`[data-verse-id="${focus.id}"]`);
      if (focus.edit) element?.querySelector('.saved-grade')?.focus({ preventScroll: true });
      else focusVerse(element);
    } else next.current?.focus({ preventScroll: true });
  }, [focus]);

  function select(passage) {
    if (locked.current || blocked) return;
    // An unfinished passage stays at the end of the queue when switching away.
    const others = queue.filter(item => item.id !== active?.id);
    const updated = active && (records === null || remaining) ? [...others, active] : others;
    setQueue(updated);
    if (passage) loadPassage(passage);
    else if (updated.length) loadPassage(updated[0]);
    else { setActive(null); setRecords(null); finish(); }
  }

  async function rate(record, quality) {
    if (locked.current || blocked) return;
    locked.current = true; setBusy(true); setMessage('');
    try {
      const result = await saveRating(record, quality, config.csrf);
      if (!mounted.current) return;
      if (result.conflict && !result.sameAttempt) { setBlocked(true); setMessage(labels.stale); return false; }
      const updated = records.map(item => item.id === record.id ? { ...item, rating: result.rating } : item);
      setRecords(updated);
      setMessage(result.conflict ? labels.conflict : typeof result.msg === 'string' ? result.msg : '');
      if (result.conflict || record.rating.quality) setFocus({ id: record.id, edit: !!result.rating.quality });
      else {
        const later = updated.slice(updated.findIndex(item => item.id === record.id) + 1).find(isDue);
        setFocus({ id: (later || updated.find(isDue))?.id });
      }
      return true;
    } catch {
      if (mounted.current) setMessage(labels.saveError);
      return false;
    } finally { locked.current = false; if (mounted.current) setBusy(false); }
  }

  const paragraphs = [];
  const romans = /^Romans 8:/.test(active?.ref || '');
  records?.forEach((record, index) => {
    if (!index || /^\s*\n/.test(record.text) || (romans && [5, 9].includes(record.versenum))) paragraphs.push([]);
    paragraphs.at(-1).push(record);
  });
  const translation = records?.[0]?.tl;
  const controls = <ReviewTools config={config} queue={queue} activeId={active?.id} disabled={busy || blocked || phase === 'finishing'}
    count={queue.length - (active && records && !remaining ? 1 : 0)} select={select} onSize={setReadingSize} />;
  return <>
    {toolsHost ? createPortal(controls, toolsHost) : controls}
    <div className="white-box-bg"><div className="main-verse-review"><div className="passage-entry">
      <div className="heritage-passage-heading">
        <p className="heritage-passage-kicker">{romans ? labels.romans : /^Psalms? /.test(active?.ref || '') ? labels.psalms : labels.bible}</p>
        <h1 className="passage-title">{active?.ref || labels.title}</h1>
        <span className="heritage-passage-version">{translation === 'NIV' ? labels.niv : translation || ''}</span>
      </div>
      <p className="heritage-review-status" role="status">{busy ? labels.saving : phase === 'finishing' ? labels.finishing : phase.startsWith('loading') ? labels.loading : message}</p>
      {blocked && <p role="alert"><a href={config.reloadUrl}>{labels.reload}</a></p>}
      {['queueError', 'passageError', 'progressError'].includes(phase) && <p role="alert">{phase === 'progressError' ? labels.progressError : labels.loadError}{' '}
        <button type="button" onClick={phase === 'queueError' ? loadQueue : phase === 'passageError' ? () => loadPassage(active) : finish}>{labels.retry}</button></p>}
      <div className="passage-text" ref={reader} key={active?.id} onKeyDownCapture={event => {
        const input = event.target;
        if (!event.nativeEvent.isComposing && input.matches('input.blank-word') &&
            (event.key === ' ' || event.key === '.') && (!input.value || input.selectionStart === 0)) event.preventDefault();
      }}>
        {records && <><div className="rating-margin-label">{labels.yourRating}</div>
          {paragraphs.map(group => <p className="reading-paragraph" key={group[0].id}>
            {group.map(record => <Fragment key={record.id}><ReviewVerse record={record} due={isDue(record)} busy={busy || blocked} labels={labels} rate={rate} />{' '}</Fragment>)}
          </p>)}</>}
      </div>
      {records && <div className="heritage-review-footer">
        <span className="heritage-review-count">{remaining ? `${total - remaining} ${labels.of} ${total} ${labels.rated}` : labels.reviewed}</span>
        <button ref={next} type="button" className="heritage-next-passage" hidden={remaining > 0} disabled={busy || blocked} onClick={() => select()}>{labels.next} →</button>
      </div>}
      {translation === 'NIV' && <p className="heritage-niv-credit">{labels.copyright}</p>}
    </div></div></div>
  </>;
}
