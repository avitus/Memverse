import React from 'react';

const paths = {
  list: 'M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1',
  right: 'M4 12h16m-6-6 6 6-6 6',
  check: 'm4 12 5 5L20 6',
  close: 'm6 6 12 12M6 18 18 6',
  add: 'M12 5v14M5 12h14',
  retry: 'M3 4v6h6M3.5 10a9 9 0 1 1 2 8',
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  bulb: 'M9 21h6M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9Z',
};

export function Icon({ i, size = 18 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[i]} />
  </svg>;
}

export function Button({ variant = 'primary', ...props }) {
  return <button type="button" className={'learn-button ' + variant} {...props} />;
}
