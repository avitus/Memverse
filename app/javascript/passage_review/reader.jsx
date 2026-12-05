import React from 'react';
import { createRoot } from 'react-dom/client';
import { PassageReview } from './PassageReview';

const element = document.getElementById('heritage-passage-review');
if (element) createRoot(element).render(<PassageReview config={JSON.parse(element.dataset.config)}
  toolsHost={document.getElementById('heritage-passage-tools')} navigate={url => window.location.assign(url)} />);
