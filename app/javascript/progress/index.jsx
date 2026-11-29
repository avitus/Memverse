import React from 'react';
import { createRoot } from 'react-dom/client';
import { Progress } from './Progress';

const element = document.getElementById('heritage-progress-page');
if (element) createRoot(element).render(<Progress config={JSON.parse(element.dataset.config)} />);
