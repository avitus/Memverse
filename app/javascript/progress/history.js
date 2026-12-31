// The Rails chart endpoints return parallel arrays. Normalize once so the
// chart and accessible table always use the same values and dates.
export function historyRows(payload, memory) {
  const dateIndex = memory ? 3 : 1;
  if (!Array.isArray(payload) || payload.length !== dateIndex + 1 || !payload.every(Array.isArray)) throw new Error('Invalid history');
  const dates = payload[dateIndex];
  if (!payload.every(values => values.length === dates.length)) throw new Error('Incomplete history');
  const valueIndices = memory ? [1, 0, 2] : [0];
  return dates.map((date, index) => {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date))) throw new Error('Invalid history date');
    const values = valueIndices.map(column => {
      const raw = payload[column][index];
      if (raw !== null && typeof raw !== 'number' && typeof raw !== 'string') throw new Error('Invalid history value');
      const value = Number(raw);
      if (!Number.isFinite(value)) throw new Error('Invalid history value');
      return value;
    });
    return { date, values };
  });
}
