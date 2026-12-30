import React from 'react';
import { createRoot } from 'react-dom/client';
import { Profile } from './Profile';

const element = document.getElementById('heritage-profile');
if (element) createRoot(element).render(<Profile config={JSON.parse(element.dataset.config)} />);
