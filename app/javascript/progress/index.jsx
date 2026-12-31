import React from 'react';
import { createRoot } from 'react-dom/client';
import { Progress } from './Progress';
import { Statistics } from './Statistics';

const element = document.getElementById('heritage-progress-page');
if (element) createRoot(element).render(<Progress config={JSON.parse(element.dataset.config)} />);

const clock = document.getElementById('heritage-statistics');
if (clock?.dataset.rows) {
  createRoot(clock).render(<Statistics rows={JSON.parse(clock.dataset.rows)} yearStart={clock.dataset.yearStart} />);
}
