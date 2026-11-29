import React, { useEffect, useMemo, useRef, useState } from 'react';
import { historyRows } from './history';

const interpolate = (text, values) => text.replace(/%\{(\w+)\}/g, (_, key) => String(values[key]));

function Chart({ rows, memory, labels }) {
  const container = useRef(null);
  const [themeVersion, setThemeVersion] = useState(0);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    const update = () => setThemeVersion(version => version + 1);
    document.addEventListener('heritage:theme', update);
    return () => document.removeEventListener('heritage:theme', update);
  }, []);
  useEffect(() => {
    if (!rows.length) { setUnavailable(false); return; }
    const theme = getComputedStyle(document.body);
    const color = name => theme.getPropertyValue(name).trim();
    const ink = color('--mv-ink'), muted = color('--mv-muted'), border = color('--mv-border');
    const names = memory ? [labels.memorized, labels.learning, labels.review_minutes] : [labels.sessions_year];
    const colors = memory ? [color('--mv-brand'), '#8197ae', color('--mv-action')] : [color('--mv-success')];
    let chart;
    try {
      chart = new window.Highcharts.Chart({
        chart: { renderTo: container.current, backgroundColor: 'transparent', style: { fontFamily: 'Arial, sans-serif' } },
        title: { text: null }, credits: { enabled: false },
        legend: { itemStyle: { color: ink }, itemHoverStyle: { color: ink } },
        xAxis: { lineColor: border, tickColor: border, labels: { style: { color: color('--mv-action') } },
          categories: rows.map(row => row.date), tickInterval: Math.max(1, Math.ceil(rows.length / (window.innerWidth < 700 ? 3 : 5))) },
        yAxis: memory ? [
          { title: { text: labels.verses, style: { color: muted } }, labels: { style: { color: muted } }, gridLineColor: border, min: 0 },
          { title: { text: labels.review_minutes, style: { color: muted } }, labels: { style: { color: muted } }, gridLineColor: border, opposite: true, min: 0 }
        ] : [{ title: { text: labels.sessions, style: { color: muted } }, labels: { style: { color: muted } }, gridLineColor: border, allowDecimals: false, min: 0 }],
        plotOptions: { series: { marker: { enabled: rows.length === 1, radius: 4 }, lineWidth: 2, animation: false } },
        series: names.map((name, index) => ({ name, data: rows.map(row => row.values[index]), color: colors[index],
          type: memory && index > 0 ? 'line' : 'area', fillOpacity: 0.09,
          dashStyle: memory && index === 1 ? 'ShortDash' : 'Solid', yAxis: memory && index === 2 ? 1 : 0 }))
      });
      setUnavailable(false);
    } catch {
      setUnavailable(true);
    }
    return () => { if (chart) chart.destroy(); };
  }, [rows, memory, labels, themeVersion]);
  return <>
    {unavailable && <p role="status">{labels.chart_unavailable}</p>}
    <div ref={container} id={memory ? 'heritage-progress' : 'heritage-consistency'} aria-hidden="true" style={{ height: memory ? 360 : 250 }} />
  </>;
}

export function History({ memory = false, url, yearStart, labels }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [range, setRange] = useState('year');
  useEffect(() => {
    const controller = new AbortController();
    setResult(null);
    async function load() {
      try {
        const response = await fetch(url, { credentials: 'same-origin', headers: { Accept: 'application/json' }, signal: controller.signal });
        if (!response.ok) throw new Error('History unavailable');
        const rows = historyRows(await response.json(), memory);
        if (!controller.signal.aborted) setResult({ rows });
      } catch {
        if (!controller.signal.aborted) setResult({ error: true });
      }
    }
    load();
    return () => controller.abort();
  }, [url, memory, attempt]);
  const rows = useMemo(() => (result?.rows || []).filter(row => !memory || range === 'all' || row.date >= yearStart), [result, memory, range, yearStart]);
  const names = memory ? [labels.memorized, labels.learning, labels.review_minutes] : [labels.sessions_year];
  const headingId = memory ? 'memory-history-title' : 'consistency-history-title';
  return <section className="white-box-with-margins" aria-labelledby={headingId}>
    <div className="heritage-page-heading"><h2 id={headingId}>{memory ? labels.memory_title : labels.consistency_title}</h2>
      {memory && <label>{labels.show} <select value={range} onChange={event => setRange(event.target.value)}>
        <option value="year">{labels.year}</option><option value="all">{labels.all}</option>
      </select></label>}
    </div>
    {!memory && <p className="heritage-muted">{labels.consistency_description}</p>}
    {!result ? <p role="status">{labels.loading}</p> : result.error ? <>
      <p role="alert">{labels.load_error}</p><button type="button" onClick={() => setAttempt(value => value + 1)}>{labels.retry}</button>
    </> : <>
      {!rows.length && <p role="status">{memory && range === 'year' && result.rows.length ? labels.no_recent_history : labels.no_history}</p>}
      <Chart rows={rows} memory={memory} labels={labels} />
      <details><summary>{labels.view_data}</summary><div className="heritage-chart-table">
        <table className="memverse-standard"><caption>{memory ? labels.memory_caption : labels.consistency_caption}</caption>
          <thead><tr>{[labels.date, ...names].map(name => <th key={name} scope="col">{name}</th>)}</tr></thead>
          <tbody>{rows.map((row, index) => <tr key={row.date + ':' + index}><th scope="row">{row.date}</th>{row.values.map((value, column) => <td key={column}>{value}</td>)}</tr>)}</tbody>
        </table>
      </div></details>
    </>}
    {memory && <p className="heritage-muted">{labels.memory_description}</p>}
  </section>;
}

export function Progress({ config }) {
  const { labels: t, stats } = config;
  return <>
    <div className="heritage-page-heading"><div><span className="heritage-eyebrow">{t.eyebrow}</span><h1>{t.title}</h1></div><a href={config.practiceUrl} className="heritage-primary">{t.practice}</a></div>
    {config.state !== 'ready' ? <div className="white-box-with-margins"><h2>{config.state === 'empty' ? t.empty_title : t.waiting_title}</h2>
      <p>{config.state === 'empty' ? t.empty_description : t.waiting_description}</p>
      {config.state === 'empty' && <a href={config.addUrl} className="heritage-primary">{t.add}</a>}
    </div> : <>
      <div className="heritage-stats">
        <div className="heritage-stat"><span>{t.memorized}</span><strong>{stats.memorized}</strong><small>{interpolate(t.total, { count: stats.total })}</small></div>
        <div className="heritage-stat"><span>{t.sessions}</span><strong>{stats.sessions}</strong><small>{t.preceding_year}</small></div>
        <div className="heritage-stat"><span>{t.daily_review}</span><strong>{interpolate(t.minutes, { count: stats.minutes })}</strong><small>{t.estimated_time}</small></div>
      </div>
      <History memory url={config.memoryUrl} yearStart={config.yearStart} labels={t} />
      <History url={config.consistencyUrl} yearStart={config.yearStart} labels={t} />
      <details className="heritage-progress-help"><summary>{t.help_title}</summary><p>{t.help_description} <a href={config.addUrl}>{t.add_more}</a>. {t.help_recall} <a href={config.referenceUrl}>{t.references}</a>.</p></details>
    </>}
  </>;
}
