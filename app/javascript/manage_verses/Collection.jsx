import React, { useRef, useState } from 'react';

const columns = ['reference', 'translation', 'efactor', 'status', 'lastTested', 'nextTest', 'interval', 'attempts', 'refInterval', 'nextRefTest', 'tags', 'verification'];
const sortable = new Set(['reference', 'efactor', 'status', 'lastTested', 'nextTest', 'interval', 'attempts', 'refInterval', 'nextRefTest']);
const widths = [50, 240, 90, 90, 170, 130, 130, 90, 90, 205, 180, 220, 220];
const interpolate = (text, values) => text.replace(/%\{(\w+)\}/g, (_, key) => String(values[key]));

export function Collection({ config }) {
  const { labels: t } = config;
  const [verses, setVerses] = useState(config.verses);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [detail, setDetail] = useState('compact');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(25);
  const [sort, setSort] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [busy, setBusy] = useState(new Set());
  const [failed, setFailed] = useState(new Set());
  const [notice, setNotice] = useState('');
  const locks = useRef(new Set());

  function value(verse, key) {
    if (key === 'verification') return verse.verified ? (verse.errorFlag ? t.error_reported : t.verified) : (verse.locked ? t.verification_pending : t.editable);
    if (key === 'status') return t.statuses[verse.status] || verse.status;
    if (verse.status === 'Pending' && ['nextTest', 'nextRefTest'].includes(key)) return t.unscheduled;
    return verse[key] ?? '';
  }
  const term = query.trim().toLocaleLowerCase();
  const matches = verses.filter(verse => (!status || verse.status === status) &&
    columns.map(key => value(verse, key)).join(' ').toLocaleLowerCase().includes(term));
  if (sort) matches.sort((a, b) => sort.direction * String(sort.key === 'reference' ? a.canonical : value(a, sort.key))
    .localeCompare(String(sort.key === 'reference' ? b.canonical : value(b, sort.key)), undefined, { numeric: true }));
  const pages = Math.max(1, Math.ceil(matches.length / size));
  const currentPage = Math.max(1, Math.min(pages, page));
  const visible = matches.slice((currentPage - 1) * size, currentPage * size);
  const visibleSelected = visible.filter(v => selected.has(v.id)).length;
  const outside = selected.size - matches.filter(v => selected.has(v.id)).length;

  function select(ids, checked) {
    setSelected(previous => {
      const next = new Set(previous);
      ids.forEach(id => checked ? next.add(id) : next.delete(id));
      return next;
    });
    setNotice('');
  }

  async function change(verse, field) {
    if (locks.current.has(verse.id) || failed.has(verse.id)) return;
    if (field === 'errorFlag' && !window.confirm(verse.errorFlag ? t.cancel_error : t.report_error)) return;
    locks.current.add(verse.id);
    setBusy(new Set(locks.current));
    try {
      const response = await fetch(field === 'status' ? verse.statusUrl : verse.flagUrl, {
        credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json', 'X-CSRF-Token': config.csrf }
      });
      if (!response.ok) throw new Error('Save failed');
      const data = await response.json();
      const updated = field === 'status' ? data.mv_status : data.mv_error_flag;
      if (field === 'status' ? !['Pending', 'Learning', 'Memorized'].includes(updated) : typeof updated !== 'boolean') throw new Error('Invalid response');
      setVerses(previous => previous.map(v => v.id === verse.id ? { ...v, [field]: updated } : v));
    } catch {
      setFailed(previous => new Set([...previous, verse.id]));
    } finally {
      locks.current.delete(verse.id);
      setBusy(new Set(locks.current));
    }
  }

  function submit(event) {
    if (!selected.size) {
      event.preventDefault();
      setNotice(t.select_required);
      return;
    }
    const deleting = event.nativeEvent.submitter?.name === 'Delete';
    if (deleting && !window.confirm(interpolate(t.delete_confirm, { count: selected.size }))) {
      event.preventDefault();
      return;
    }
    event.currentTarget.action = deleting ? config.deleteUrl : config.actionUrl;
  }

  return <div className="white-box-bg"><div className="mv-manage">
    <div className="top-heading"><h2>{t.title}</h2>
      {!!verses.length && <div className="mv-manage-filter"><input type="search" id="filter" aria-label={t.search} placeholder={t.search}
        aria-describedby={detail === 'compact' ? 'collection-search-help' : undefined}
        value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} /></div>}
    </div>
    {!!verses.length && detail === 'compact' && <p className="heritage-muted" id="collection-search-help">{t.search_help}</p>}
    {!verses.length ? <p>{t.empty} <a href={config.addUrl}>{t.add}</a></p> : <div className="verse-list">
      <form method="post" action={config.actionUrl} id="manage_verses_form" onSubmit={submit}>
        <input type="hidden" name="authenticity_token" value={config.csrf} />
        {[...selected].map(id => <input key={id} type="hidden" name="mv[]" value={id} />)}
        <div className="heritage-collection-tools">
          <label>{t.status} <select id="heritage-status" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
            <option value="">{t.all}</option>{Object.entries(t.statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
          <label>{t.view} <select id="heritage-detail" value={detail} onChange={e => setDetail(e.target.value)}><option value="compact">{t.compact}</option><option value="all">{t.details}</option></select></label>
          <a href={config.addUrl} className="heritage-primary">{t.add}</a>
        </div>
        <div className="heritage-selection">
          <span id="heritage-selection-count" role="status">{notice || interpolate(t.selected, { count: selected.size }) + (outside ? ' · ' + interpolate(t.outside, { count: outside }) : '')}</span>
          <button type="button" onClick={() => select(matches.map(v => v.id), true)}>{t.select_matching}</button>
          <button type="button" onClick={() => { setSelected(new Set()); setNotice(''); }}>{t.clear}</button>
        </div>
        {failed.size > 0 && <p role="alert">{t.save_error}</p>}
        {detail === 'all' && <p className="heritage-muted">{t.ease_help}</p>}
        <div className="collection-scroll" role="region" aria-label={t.title} tabIndex={0}>
          <table className={'memverse-standard' + (detail === 'compact' ? ' heritage-compact' : '')}>
            <colgroup>{widths.map((width, index) => <col key={index} style={{ width }} />)}</colgroup>
            <thead><tr><th><input id="checkAll" type="checkbox" aria-label={t.select_page}
              checked={visible.length > 0 && visibleSelected === visible.length}
              ref={node => { if (node) node.indeterminate = visibleSelected > 0 && visibleSelected < visible.length; }}
              onChange={e => select(visible.map(v => v.id), e.target.checked)} /></th>
              {columns.map(key => <th key={key} aria-sort={sort?.key === key ? (sort.direction === 1 ? 'ascending' : 'descending') : undefined}>
                {sortable.has(key) ? <a href="#" onClick={e => { e.preventDefault(); setSort({ key, direction: sort?.key === key ? -sort.direction : 1 }); }}>{t.columns[key]}</a> : t.columns[key]}
              </th>)}
            </tr></thead>
            <tbody>{visible.map(verse => <tr key={verse.id}>
              <td><input className="boxes" type="checkbox" id={'mv_' + verse.id} aria-label={interpolate(t.select_verse, { reference: verse.reference })}
                checked={selected.has(verse.id)} onChange={e => select([verse.id], e.target.checked)} /></td>
              {columns.map(key => <td key={key} className={key === 'reference' ? 'mv-col-ref' : key === 'tags' ? 'mv-col-tags' : undefined}>
                {key === 'reference' ? <a href={verse.url}>{verse.reference}</a>
                  : key === 'status' || (key === 'verification' && verse.verified) ? <>
                    <span>{value(verse, key)}</span>
                    <button type="button" className="collection-link" disabled={busy.has(verse.id) || failed.has(verse.id)}
                      onClick={() => change(verse, key === 'status' ? 'status' : 'errorFlag')}>
                      {key === 'status' ? (verse.status === 'Pending' ? t.resume : t.pause)
                        : (verse.errorFlag ? t.withdraw : t.report)}
                    </button>
                  </>
                  : key === 'verification' && !verse.locked ? <a href={verse.editUrl}>{t.editable}</a>
                  : value(verse, key)}
              </td>)}
            </tr>)}</tbody>
          </table>
        </div>
        <div className="heritage-pagination">
          <span id="heritage-range" role="status">{matches.length ? interpolate(t.range, { first: (currentPage - 1) * size + 1, last: Math.min(currentPage * size, matches.length), count: matches.length }) : t.no_matches}</span>
          <label>{t.per_page} <select value={size} onChange={e => { setSize(Number(e.target.value)); setPage(1); }}>{[25, 50, 100].map(n => <option key={n}>{n}</option>)}</select></label>
          <button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>{t.previous}</button>
          <label>{t.page} <input type="number" min="1" max={pages} value={currentPage} onChange={e => setPage(Math.max(1, Math.min(pages, Number(e.target.value) || 1)))} onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }} /></label>
          <button type="button" disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>{t.next}</button>
        </div>
        <div className="mv-manage-actions">
          <input type="submit" name="Show" value={selected.size === 1 ? t.view_verse : t.actions.show_selected} />
          <input type="submit" name="Prompt" value={t.show_letters} />
          {selected.size !== 1 && <select name="format" aria-label={t.format}><option value="html">{t.screen}</option><option value="pdf">{t.print}</option></select>}
          <input type="submit" name="Delete" value={t.actions.delete_selected} />
        </div>
      </form>
    </div>}
  </div></div>;
}
