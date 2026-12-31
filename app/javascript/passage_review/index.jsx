import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { VerseWords } from './VerseWords';

window.mountHeritageVerseWords = function (host, tokens, verseNumber, onComplete) {
  const root = createRoot(host);
  flushSync(() => root.render(<VerseWords {...{ tokens, verseNumber, onComplete }} />));
  return () => root.unmount();
};
