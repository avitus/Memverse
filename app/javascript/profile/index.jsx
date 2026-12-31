import React from 'react';
import { createRoot } from 'react-dom/client';
import { Profile } from './Profile';
import { ClassicProfile } from './ClassicProfile';

const element = document.querySelector('#classic-profile, #heritage-profile');
if (element) {
  const config = JSON.parse(element.dataset.config);
  const Settings = element.id === 'classic-profile' ? ClassicProfile : Profile;
  // A draft handoff or a validation error renders directly from the PATCH action.
  // Keep refresh and bookmarks on the normal GET route.
  if (location.pathname !== config.profileUrl) history.replaceState(null, '', config.profileUrl);
  createRoot(element).render(<Settings config={config} />);
}
