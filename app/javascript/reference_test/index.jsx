import React from 'react';
import { createRoot } from 'react-dom/client';
import { ReferenceTest } from './ReferenceTest';
import { scoreAnswer } from './scoring';

const element = document.getElementById('heritage-reference-test');
if (element) createRoot(element).render(<ReferenceTest config={JSON.parse(element.dataset.config)}
  score={(answer, question) => scoreAnswer(answer, question, window.parseVerseRef, window.refTestState.calcRefScore)}
  validReference={value => window.validVerseRef(value)} />);
