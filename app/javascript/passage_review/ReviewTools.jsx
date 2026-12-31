import React, { useEffect, useRef, useState } from 'react';

export function ReviewTools({ config, queue, activeId, disabled, translation, select, onSize }) {
  const labels = config.labels;
  const picker = useRef(null);
  const [search, setSearch] = useState('');
  const [size, setSize] = useState('medium');
  const others = queue.filter(passage => passage.id !== activeId);

  useEffect(() => {
    function closeOutside(event) {
      const menu = picker.current;
      if (menu?.open && !menu.contains(event.target)) menu.open = false;
    }
    document.addEventListener('click', closeOutside, true);
    return () => document.removeEventListener('click', closeOutside, true);
  }, []);

  return <>
    {others.length > 0 && <details ref={picker} className="heritage-queue heritage-passage-picker">
      <summary>{labels.passages}<span className="heritage-queue-count">{others.length}</span></summary>
      <div className="upcoming-passages upcoming" aria-label={labels.upcoming}>
        <input className="heritage-queue-search" type="search" aria-label={labels.find} placeholder={labels.find}
          value={search} onChange={event => setSearch(event.target.value)} />
        <ul className="passage-list">{others.map(passage =>
          <li key={passage.id} hidden={!passage.ref.toLowerCase().includes(search.trim().toLowerCase())}>
            <button type="button" disabled={disabled} onClick={() => {
              picker.current.open = false;
              picker.current.querySelector('summary').focus({ preventScroll: true });
              select(passage);
            }}>{passage.ref}</button>
          </li>)}</ul>
      </div>
    </details>}
    <details className="heritage-reading-settings">
      <summary>{labels.settingsHelp}</summary>
      <div className="heritage-reading-panel">
        <h2>{labels.settings}</h2>
        <label className="reading-size-label">{labels.textSize}
          <select id="passage-reading-size" value={size} onChange={event => { setSize(event.target.value); onSize(event.target.value); }}>
            {['small', 'medium', 'large'].map(value => <option key={value} value={value}>{labels[value]}</option>)}
          </select>
        </label>
        <h3>{labels.keyboard}</h3><p>{labels.instructions}</p><p>{labels.hints}</p>
        <a href={config.individualUrl}>{labels.individual}</a><a href={config.referenceUrl}>{labels.references}</a>
        {translation === 'NIV' && <p className="heritage-niv-credit">{labels.copyright}</p>}
      </div>
    </details>
  </>;
}
