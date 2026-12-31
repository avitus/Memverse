import React from 'react';
import { createRoot } from 'react-dom/client';
import { Collection } from './Collection';

const element = document.getElementById('heritage-manage-verses');
if (element) createRoot(element).render(<Collection config={JSON.parse(element.dataset.config)} />);
