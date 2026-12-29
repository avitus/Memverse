import React, { Fragment, useEffect, useRef, useState } from 'react';
import { Button, Icon } from './Controls';
import { clean, compare } from './practice';

export function Recall({ verse, labels, count, advance, reset, study, open }) {
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [finished, setFinished] = useState(false);
  const field = useRef(null);
  useEffect(() => { field.current.focus({ preventScroll: true }); }, []);

  function check() {
    if (clean(text)) setResult(compare(verse.text, text));
  }

  if (!result) return <>
    <label className="sub" htmlFor="learn-recall">{labels.typeVerse}</label>
    <textarea ref={field} value={text} id="learn-recall" dir="auto" autoComplete="off" spellCheck={false}
      autoCorrect="off" placeholder={labels.typing} maxLength={Math.max(2000, verse.text.length * 2)}
      onChange={event => setText(event.target.value)}
      onKeyDown={event => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.nativeEvent.isComposing) check();
      }} />
    <p className="meta note">{labels.ignored}</p>
    <div className="actions">
      <Button variant="quiet" onClick={study}><Icon i="book" />{labels.reread}</Button>
      <Button disabled={!clean(text)} onClick={check}>{labels.checkVerse}<Icon i="right" /></Button>
    </div>
  </>;

  if (finished) return <>
    <div className="ok inline" role="status"><Icon i="check" />{labels.finished}</div>
    <p className="learn-exercise" dir="auto">{verse.text}</p>
    <div className="actions"><Button variant="quiet" onClick={reset}>{labels.again}</Button>
      <Button onClick={() => count ? advance() : open()}>{count ? labels.nextVerse : labels.choose}<Icon i="right" /></Button>
    </div>
  </>;

  const { source, draft, matched, kept, gaps, exact } = result;
  return <>
    <div className={'row guidance ' + (exact ? 'ok' : '')} role="status">
      {exact ? <span className="inline"><Icon i="check" />{labels.perfect}</span> :
        <><span>{matched.size === source.length ? labels.extra : labels.review}</span>
          <span>{labels.inOrder} · {matched.size} {labels.of} {source.length}</span></>}
    </div>
    <p className="learn-exercise" dir="auto">{source.map(({ before, word, after }, i) =>
      <Fragment key={i}>{before}{matched.has(i) ? word : <mark>{word}</mark>}{after}</Fragment>)}</p>
    {!exact && <div className="attempt">
      <div className="eyebrow">{labels.attempt}</div>
      <p dir="auto">{draft.map(({ before, word, after }, i) => <Fragment key={i}>{before}
        {gaps.has(i) && kept.has(i) && <span className="missing" aria-label={labels.omitted} />}
        {kept.has(i) ? word : <del>{word}</del>}{after}</Fragment>)}
        {gaps.has(draft.length) && <span className="missing" aria-label={labels.omitted} />}</p>
    </div>}
    <div className="actions">
      {count > 0 ? <Button variant="quiet" onClick={() => advance(true)}><Icon i="retry" />
        {labels.later} {count} {count === 1 ? labels.verse : labels.verses}</Button> :
        <Button variant="quiet" onClick={exact ? reset : study}>{exact ? labels.again : labels.reread}</Button>}
      {exact ? <Button onClick={() => count ? advance() : setFinished(true)}>
        {count ? labels.nextVerse : labels.finish}<Icon i="right" /></Button> :
        <Button onClick={reset}>{labels.tryAgain}<Icon i="right" /></Button>}
    </div>
  </>;
}
