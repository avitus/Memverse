import React, { Fragment, useEffect, useRef, useState } from 'react';
import { Button, Icon } from './Controls';
import { chooseGaps, clean, tokenize } from './practice';

export function LearningRound({ text, firstLetters, retry, labels, next, repeat }) {
  const [tokens] = useState(() => tokenize(text));
  const [targets] = useState(() => {
    if (retry.length) return retry;
    if (!firstLetters) return chooseGaps(tokens);
    return tokens.flatMap(({ word }, i) => clean(word) ? [i] : []);
  });
  const [values, setValues] = useState({});
  const [assisted, setAssisted] = useState({});
  const [selected, setSelected] = useState(targets[0]);
  const [hint, setHint] = useState(null);
  const [message, setMessage] = useState('');
  const fields = useRef([]);
  const timer = useRef();
  const actions = useRef(null);
  const letters = firstLetters && !retry.length;
  const left = targets.filter(i => !values[i]?.correct);
  const active = left.includes(selected) ? selected : left[0];
  const done = !left.length;
  const review = targets.filter(i => assisted[i]);
  const wrong = !done && values[active] && !values[active].composing &&
    !clean(tokens[active].word).startsWith(clean(values[active].value));

  useEffect(() => {
    fields.current[targets[0]]?.focus({ preventScroll: true });
    return () => clearTimeout(timer.current);
  }, []);
  useEffect(() => {
    if (done) actions.current.querySelector('.primary').focus({ preventScroll: true });
  }, [done]);

  function peek(i) {
    const full = letters || assisted[i] || Array.from(tokens[i].word).length === 1;
    setAssisted(previous => ({ ...previous, [i]: full ? 'word' : 'letter' }));
    setMessage('');
    setHint(i);
    fields.current[i].focus({ preventScroll: true });
    fields.current[i].select();
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setHint(null), 1800);
  }

  function enter(i, raw, composing = false) {
    const value = composing ? raw : raw.trimStart();
    const correct = !composing && clean(value) === clean(tokens[i].word);
    setHint(null);
    setMessage('');
    setValues(previous => ({ ...previous, [i]: { value, composing, correct } }));
    if (!correct) return;
    const following = left.find(j => j > i) ?? left.find(j => j !== i);
    if (following !== undefined) {
      fields.current[following].focus({ preventScroll: true });
      fields.current[following].select();
    }
  }

  function check() {
    if (done) return review.length ? repeat(review) : next();
    const i = left.find(j => values[j]?.value) ?? active;
    fields.current[i].focus();
    fields.current[i].select();
    setHint(null);
    setMessage(values[i]?.value ? labels.tryWord : labels.continueTyping);
  }

  const cue = done ? (review.length ? labels.retryWords : labels.correct) :
    retry.length ? labels.retryHelp : letters ? labels.initials : labels.missing;
  const feedback = hint !== null ? (assisted[hint] === 'word' ?
    labels.answer + ' ' + tokens[hint].word : labels.starts + ' ' + Array.from(tokens[hint].word)[0]) :
    message || (wrong ? labels.tryWord : '');
  return <>
    <div className="row guidance" aria-live="polite">
      <span className={done ? 'inline ok' : ''}>{done && <Icon i="check" size={16} />}{cue}</span>
      <span className="count">{targets.length - left.length} {labels.of} {targets.length} {targets.length === 1 ? labels.word : labels.words}</span>
    </div>
    <p className="learn-exercise" dir="auto">{tokens.map(({ before, word, after }, i) => {
      const pos = targets.indexOf(i);
      if (pos < 0) return before + word + after;
      const solved = values[i]?.correct;
      const value = values[i]?.value || '';
      const initial = Array.from(word)[0];
      const preview = hint === i ? (assisted[i] === 'word' ? word : initial) : value || (letters ? initial : '');
      const state = solved ? 'solved' : active !== i ? '' : wrong && hint !== i ? 'active wrong' : 'active';
      return <Fragment key={i}>{before}<span className={'slot ' + state} data-word={word}>
        {solved ? <span>{word}</span> : <>
          <span aria-hidden="true" className={hint === i || (!value && letters) ? 'answer' : ''}>{preview}</span>
          <input aria-label={labels.blank + ' ' + (pos + 1) + (letters ? ', ' + labels.starts + ' ' + initial : '')}
            aria-invalid={!!wrong && active === i} ref={el => { fields.current[i] = el; }} value={value}
            onFocus={() => { setSelected(i); if (i !== active) { setMessage(''); setHint(null); } }}
            autoComplete="off" spellCheck={false} autoCapitalize="none" autoCorrect="off"
            onKeyDown={event => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === 'ArrowDown') { event.preventDefault(); peek(i); }
              if (event.key === 'Enter') { event.preventDefault(); check(); }
            }}
            onChange={event => enter(i, event.target.value, event.nativeEvent.isComposing)}
            onCompositionEnd={event => enter(i, event.currentTarget.value)}
            onScroll={event => { event.currentTarget.previousElementSibling.scrollLeft = event.currentTarget.scrollLeft; }} />
        </>}
      </span>{after}</Fragment>;
    })}</p>
    <div className={'learn-feedback ' + (wrong ? 'err' : '')} role="status">{feedback}</div>
    <div className="actions" ref={actions}>
      {!done ? <Button variant="quiet" onClick={() => peek(active)}><Icon i="bulb" />
        {letters || assisted[active] ? labels.showWord : labels.showHint}<kbd aria-hidden="true">↓</kbd></Button> :
        <Button variant="quiet" onClick={() => repeat([])}><Icon i="retry" />{labels.restart}</Button>}
      <Button onClick={check}>{!done ? labels.checkWords : review.length ? labels.noHints :
        firstLetters ? labels.tryRecall : labels.tryLetters}<Icon i="right" /></Button>
    </div>
  </>;
}
