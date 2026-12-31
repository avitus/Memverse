import React from 'react';
import { createRoot } from 'react-dom/client';
import { Dashboard } from './Dashboard';

const element = document.getElementById('heritage-home-dashboard');
if (element) createRoot(element).render(<Dashboard config={JSON.parse(element.dataset.config)} />);
