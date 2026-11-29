import React from 'react';
import { createRoot } from 'react-dom/client';
import { DailyReview } from './DailyReview';

const element = document.getElementById('heritage-daily-review');
if (element) createRoot(element).render(<DailyReview config={JSON.parse(element.dataset.config)}
  compare={(verse, guess) => window.verseFeedback(verse.text, guess, verse.feedback,
    !verse.mnemonic || verse.mnemonic === '-', true)} />);
