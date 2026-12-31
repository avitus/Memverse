import React, { useLayoutEffect, useRef, useState } from 'react';
import { VerseWords } from './VerseWords';
import { arrangeRatings } from './layout';

export function ReviewVerse({ record, due, busy, labels, rate }) {
  const [tokens] = useState(() => due ? window.verseBlankTokens(record.text, record.test_interval * 5 + 25) : null);
  const [complete, setComplete] = useState(() => !tokens?.some(token => token.blank));
  const [editing, setEditing] = useState(false);
  const verse = useRef(null);
  const focusRating = useRef(false);
  const choosing = editing || !record.rating.quality;
  const quality = record.rating.quality;
  useLayoutEffect(() => {
    arrangeRatings(verse.current.closest('.passage-text'));
    if (focusRating.current) {
      verse.current.querySelector('.rating-options button')?.focus({ preventScroll: true });
      focusRating.current = false;
    }
  });
  useLayoutEffect(() => { setEditing(false); }, [quality]);
  return <span ref={verse} data-verse-id={record.id}
    className={`single-verse-in-passage heritage-review-verse${due ? ' due-mv' : ''}`}>
    <span className="full-text"><sup className="versenum">{record.versenum}</sup>{tokens
      ? <span><VerseWords tokens={tokens} verseNumber={record.versenum} onComplete={() => { focusRating.current = true; setComplete(true); }} /></span>
      : record.text}</span>
    {(tokens || quality) && <span className="verse-end"><span className="verse-rating" hidden={!complete}>
      <button type="button" className="saved-grade" hidden={choosing} disabled={busy} aria-expanded={false}
        aria-label={`Verse ${record.versenum}, rated ${quality}. Change rating`} onClick={() => {
          setEditing(true);
          requestAnimationFrame(() => verse.current?.querySelector(`.rating-options button[value="${quality}"]`)?.focus({ preventScroll: true }));
        }}>{quality}</button>
      <span className="rating-options" role="group" aria-label={`Rate verse ${record.versenum}`} hidden={!choosing}
        onKeyDown={event => { if (event.key === 'Escape' && quality) {
          setEditing(false); requestAnimationFrame(() => verse.current?.querySelector('.saved-grade')?.focus({ preventScroll: true }));
        } }}>
        {labels.ratings.map((label, index) => <button type="button" key={index} value={index + 1} disabled={busy}
          title={label} aria-label={`Verse ${record.versenum}, ${index + 1} of 5, ${label}`} aria-pressed={quality === index + 1}
          onClick={async () => {
            if (await rate(record, index + 1)) {
              setEditing(false);
              if (quality) requestAnimationFrame(() => verse.current?.querySelector('.saved-grade')?.focus({ preventScroll: true }));
            }
          }}>{index + 1}</button>)}
      </span>
    </span></span>}
  </span>;
}
