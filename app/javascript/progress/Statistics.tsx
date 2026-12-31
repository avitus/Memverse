import React, { useMemo, useState } from 'react';

type Row = [string, number | null, number | null, number | null];
type Metric = 1 | 2 | 3;
const metrics = [
  { column: 1, name: 'Verses memorized', color: 'var(--mv-brand)', note: 'Across all members' },
  { column: 2, name: 'Verses in progress', color: 'var(--mv-success)', note: 'Currently being learned' },
  { column: 3, name: 'Active members', color: 'var(--mv-action)', note: 'In the past month' }
] as const;
const number = new Intl.NumberFormat('en-US');
const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const month = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const count = (value: number | null) => value === null ? '—' : number.format(value);

function series(rows: Row[], column: Metric) {
  const points = rows.flatMap(row => {
    const value = row[column];
    return value === null ? [] : [{ time: Date.parse(row[0]), value }];
  });
  if (!points.length) return null;

  const start = points[0].time;
  const end = points[points.length - 1].time;
  const values = points.map(point => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const step = Math.max(1, (max - min) / 4);
  const scale = 10 ** Math.floor(Math.log10(step));
  const interval = Math.ceil(step / scale) * scale;
  const low = Math.max(0, Math.floor(min / interval) * interval - (min === max ? interval : 0));
  const high = low + 4 * Math.max(1, Math.ceil((max - low) / (4 * scale))) * scale;
  const ticks = Array.from({ length: 5 }, (_, i) => high - (high - low) * i / 4);
  const coords = points.map(point => ({
    ...point,
    x: end === start ? 50 : (point.time - start) / (end - start) * 100,
    y: (high - point.value) / (high - low) * 100
  }));
  const path = coords.map(({ x, y }) => x.toFixed(3) + ',' + y.toFixed(3)).join(' ');
  return { coords, path, ticks, start, end };
}

type Trend = NonNullable<ReturnType<typeof series>>;

function Line({ trend, mini = false }: { trend: Trend, mini?: boolean }) {
  return <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    {!mini && trend.start !== trend.end && <>
      <defs><linearGradient id="clock-fill" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="currentColor" stopOpacity=".18" />
        <stop offset="1" stopColor="currentColor" stopOpacity=".015" />
      </linearGradient></defs>
      <polygon points={'0,100 ' + trend.path + ' 100,100'} fill="url(#clock-fill)" />
    </>}
    <polyline points={trend.path} fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke"
      strokeWidth={mini ? 1.6 : 2.5} strokeLinejoin="round" />
  </svg>;
}

function Plot({ trend, name }: { trend: Trend, name: string }) {
  const { coords, ticks, start, end } = trend;
  const last = coords.length - 1;
  const [index, setIndex] = useState(last);
  const point = coords[index];
  const label = day.format(point.time) + ' · ' + count(point.value);
  const short = end - start < 124 * 86400000;
  const dates = start === end ? [start] : Array.from({ length: short ? 2 : 5 }, (_, i) =>
    start + (end - start) * i / (short ? 1 : 4));

  function inspect(event: React.PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width * 100;
    const next = coords.findIndex(p => p.x >= x);
    if (next < 1) return setIndex(next < 0 ? last : 0);
    setIndex(coords[next].x - x < x - coords[next - 1].x ? next : next - 1);
  }

  return <>
    <div className="clock-reading">{label}</div>
    <div className="clock-plot">
      {ticks.map((value, i) => <div className="clock-grid" key={i} style={{ top: i * 25 + '%' }}>
        <span>{count(value)}</span>
      </div>)}
      <Line trend={trend} />
      <div className="clock-guide" style={{ left: point.x + '%' }}>
        <span style={{ top: point.y + '%' }} />
      </div>
      <div className="clock-dates" aria-hidden="true">
        {dates.map(time => <span key={time}>{(short ? day : month).format(time)}</span>)}
      </div>
      {last > 0 && <div className="clock-scrub" role="slider" tabIndex={0} aria-label={name + ' by date'}
        aria-valuemin={0} aria-valuemax={last} aria-valuenow={index} aria-valuetext={label}
        onPointerMove={inspect} onPointerDown={inspect} onPointerLeave={event => {
          if (event.pointerType === 'mouse') setIndex(last);
        }}
        onKeyDown={event => {
          const keys = { ArrowLeft: index - 1, ArrowDown: index - 1, ArrowRight: index + 1, ArrowUp: index + 1, Home: 0, End: last };
          if (!Object.prototype.hasOwnProperty.call(keys, event.key)) return;
          event.preventDefault();
          setIndex(Math.max(0, Math.min(last, keys[event.key as keyof typeof keys])));
        }} />}
    </div>
  </>;
}

export function Statistics({ rows, yearStart }: { rows: Row[], yearStart: string }) {
  const [selected, select] = useState(0);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState(false);
  const visible = useMemo(() => all ? rows : rows.filter(row => row[0] >= yearStart), [all, rows, yearStart]);
  const trends = useMemo(() => metrics.map(metric => series(visible, metric.column)), [visible]);
  const latest = rows[rows.length - 1];
  const metric = metrics[selected];
  const trend = trends[selected];
  if (!latest) return <p role="status">No community statistics are available yet.</p>;

  return <>
    <div className="clock-totals" role="group" aria-label="Choose a statistic">
      {metrics.map(({ name, column, color, note }, i) =>
        <button key={column} type="button" aria-pressed={selected === i} onClick={() => select(i)} style={{ color }}>
          <span>{name}</span>
          <strong>{count(latest[column])}</strong>
          <small>{note}</small>
          {trends[i] && trends[i].coords.length > 1 && <Line trend={trends[i]} mini />}
        </button>)}
    </div>
    <section className="clock-history" aria-labelledby="clock-title" style={{ color: metric.color }}>
      <div className="clock-heading">
        <h2 id="clock-title">{metric.name}</h2>
        <div role="group" aria-label="Time range">
          <button type="button" aria-pressed={!all} onClick={() => setAll(false)}>1 year</button>
          <button type="button" aria-pressed={all} onClick={() => setAll(true)}>All time</button>
        </div>
      </div>
      {trend ? <Plot key={selected + '-' + all} trend={trend} name={metric.name} /> :
        <p role="status">No values recorded for this period.</p>}
      <details onToggle={event => setOpen(event.currentTarget.open)}>
        <summary>View chart data</summary>
        {open && <div className="clock-table" tabIndex={0} role="region" aria-label="Community statistics">
          <table>
            <thead><tr><th scope="col">Date</th>{metrics.map(m => <th key={m.column} scope="col">{m.name}</th>)}</tr></thead>
            <tbody>{visible.slice().reverse().map(row => <tr key={row[0]}>
              <th scope="row">{day.format(Date.parse(row[0]))}</th>
              {metrics.map(m => <td key={m.column}>{count(row[m.column])}</td>)}
            </tr>)}</tbody>
          </table>
        </div>}
      </details>
    </section>
  </>;
}
