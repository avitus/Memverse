import React from 'react';
import { createRoot } from 'react-dom/client';
import { Learn } from './Learn';

const element = document.getElementById('heritage-learn');
if (element) createRoot(element).render(<Learn config={JSON.parse(element.dataset.config)}
  toolsHost={document.getElementById('heritage-learn-tools')} />);
