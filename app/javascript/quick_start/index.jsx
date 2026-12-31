import React from 'react';
import { createRoot } from 'react-dom/client';
import { QuickStart } from './QuickStart';

const element = document.getElementById('heritage-quick-start');
if (element) createRoot(element).render(<QuickStart config={JSON.parse(element.dataset.config)} />);
