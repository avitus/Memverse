import React, { Fragment, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { PassageWord } from '../passage_review/PassageWord';

export function LearningRound({ tokens, matches, onComplete, labels }) {
  const [answers, setAnswers] = useState({});
  const [hint, setHint] = useState(null);
  const inputs = useRef([]);
  const timer = useRef();
  const frame = useRef();
  const completed = useRef(false);
  useEffect(() => {
    inputs.current.find(Boolean)?.focus({ preventScroll: true });
    return () => { clearTimeout(timer.current); cancelAnimationFrame(frame.current); };
  }, []);

  function enter(index, value, composing = false) {
    if (completed.current) return;
    clearTimeout(timer.current);
    setHint(null);
    const correct = !composing && matches(tokens[index].word, value.trim());
    if (!correct) {
      setAnswers(previous => ({ ...previous, [index]: { value, correct: false } }));
      return;
    }
    flushSync(() => setAnswers(previous => ({ ...previous, [index]: { value, correct: true } })));
    const next = inputs.current.slice(index + 1).find(Boolean) || inputs.current.find(Boolean);
    if (next) frame.current = requestAnimationFrame(() => next.focus({ preventScroll: true }));
    else { completed.current = true; onComplete(); }
  }

  let blank = 0;
  return <p className="learn-exercise">{tokens.map((token, index) => {
    if (token.blank) blank++;
    return <Fragment key={index}>{index > 0 && ' '}{token.blank
      ? <PassageWord word={token.word} editing={!answers[index]?.correct}
          value={hint === index ? token.word : answers[index]?.value || ''}
          inputProps={{ ref: element => { inputs.current[index] = element; }, className: 'blank-word',
            'aria-label': `${labels.blank} ${blank}`, 'aria-describedby': 'learn-word-help',
            onChange: event => enter(index, event.target.value, event.nativeEvent.isComposing),
            onCompositionEnd: event => enter(index, event.currentTarget.value),
            onKeyDown: event => {
              if (event.key !== 'ArrowDown' || event.nativeEvent.isComposing) return;
              event.preventDefault();
              clearTimeout(timer.current);
              setHint(index);
              timer.current = setTimeout(() => setHint(null), 1100);
            }
          }} /> : token.word}</Fragment>;
  })}</p>;
}
