import React, { useEffect, useState } from 'react';

export function ReviewTools({ config, queue, activeId, disabled, select, count, onSize }) {
  const labels = config.labels;
  const [search, setSearch] = useState('');
  const [size, setSize] = useState('medium');
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('memverse-heritage-theme') === 'dark' ? 'dark' : 'light'; } catch { return 'light'; }
  });
  useEffect(() => {
    document.body.dataset.theme = theme;
    document.dispatchEvent(new Event('heritage:theme'));
    try { localStorage.setItem('memverse-heritage-theme', theme); } catch { /* Storage may be disabled. */ }
  }, [theme]);
  return <>
    <details className="heritage-queue heritage-passage-picker">
      <summary>{labels.passages}<span className="heritage-queue-count">{count}</span></summary>
      <div className="upcoming-passages upcoming" aria-label={labels.upcoming}>
        <input className="heritage-queue-search" type="search" aria-label={labels.find} placeholder={labels.find}
          value={search} onChange={event => setSearch(event.target.value)} />
        <ul className="passage-list">{queue.filter(passage => passage.id !== activeId).map(passage =>
          <li key={passage.id} hidden={!passage.ref.toLowerCase().includes(search.trim().toLowerCase())}>
            <button type="button" disabled={disabled} onClick={event => {
              const picker = event.currentTarget.closest('details');
              picker.open = false;
              picker.querySelector('summary').focus({ preventScroll: true });
              select(passage);
            }}>{passage.ref}</button>
          </li>)}</ul>
      </div>
    </details>
    <details className="heritage-reading-settings">
      <summary aria-label={labels.settingsHelp}>Aa</summary>
      <div className="heritage-reading-panel">
        <h2>{labels.settings}</h2>
        <label className="reading-size-label">{labels.textSize}
          <select id="passage-reading-size" value={size} onChange={event => { setSize(event.target.value); onSize(event.target.value); }}>
            {['small', 'medium', 'large'].map(value => <option key={value} value={value}>{labels[value]}</option>)}
          </select>
        </label>
        <button type="button" aria-label={theme === 'dark' ? labels.lightAppearance : labels.darkAppearance}
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? labels.light : labels.dark}</button>
        <h3>{labels.keyboard}</h3><p>{labels.instructions}</p><p>{labels.hints}</p>
        <a href={config.individualUrl}>{labels.individual}</a><a href={config.referenceUrl}>{labels.references}</a>
      </div>
    </details>
  </>;
}
