import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QuizRoom } from './QuizRoom';
import { liveClient } from './client';
import { rehearsalClient, rehearsalStates } from './rehearsal';

function Rehearsal({ config }) {
  const [sample, select] = useState('busy');
  const [round, restart] = useState(0);
  const demo = React.useMemo(() => ({ ...config, sample, translation: 'KJV' }), [config, sample]);
  return (
    <>
      <div className="mq-rehearsal">
        <label>
          Preview state{' '}
          <select value={sample} onChange={(e) => select(e.target.value)}>
            {Object.entries(rehearsalStates).map(([key, label]) => (
              <option value={key} key={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button onClick={() => restart((r) => r + 1)}>Restart preview</button>
      </div>
      <QuizRoom key={sample + round} config={demo} connect={rehearsalClient} />
    </>
  );
}

const node = document.getElementById('heritage-live-quiz');
if (node) {
  const config = JSON.parse(node.dataset.config);
  createRoot(node).render(
    config.rehearsal ? <Rehearsal config={config} /> : <QuizRoom config={config} connect={liveClient} />,
  );
}
