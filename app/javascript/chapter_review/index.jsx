import React from 'react';
import { createRoot } from 'react-dom/client';
import { ChapterReview } from './ChapterReview';

const element = document.getElementById('heritage-chapter-review');
if (element) createRoot(element).render(<ChapterReview config={JSON.parse(element.dataset.config)}
  compare={(text, guess) => window.verseFeedback(text, guess, true, true, true)} />);
