async function post(path, fields, format = 'json') {
  const response = await fetch(path, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'X-CSRF-Token': document.querySelector('meta[name="csrf-token"]')?.content || '',
      Accept: format === 'json' ? 'application/json' : 'text/javascript',
    },
    body: new URLSearchParams(fields),
  });
  if (!response.ok || response.redirected) throw new Error('Request failed');
  return format === 'json' ? response.json() : undefined;
}

export function liveClient(config, receive) {
  const channel = 'quiz-' + config.quizId;
  const client = new window.PubNub({
    subscribeKey: config.subscribeKey,
    userId: config.userId,
    restore: true,
  });
  const abort = new AbortController();
  let sequence = 0,
    rosterVersion = 0,
    occupancy = 0;
  let occupants = new Set();
  const names = new Map();
  const publishRoster = () =>
    receive({
      meta: 'roster',
      occupancy,
      names: [...occupants].map((id) => names.get(id) || 'Participant ' + id),
    });
  async function resolveName(id) {
    if (!/^\d+$/.test(id) || names.has(id)) return;
    names.set(id, 'Participant ' + id);
    try {
      const response = await fetch('/users/' + id + '.json', { signal: abort.signal });
      if (!response.ok || abort.signal.aborted) return;
      const user = await response.json();
      names.set(id, user.name || names.get(id));
      if (!abort.signal.aborted) publishRoster();
    } catch {
      /* Occupancy still works if a profile cannot be loaded. */
    }
  }
  async function syncRoster() {
    const version = ++rosterVersion;
    try {
      const data = (await client.hereNow({ channels: [channel], includeUUIDs: true })).channels[channel];
      if (!data || abort.signal.aborted || version !== rosterVersion) return;
      occupants = new Set(data.occupants.map((o) => String(o.uuid)));
      occupancy = data.occupancy;
      publishRoster();
      occupants.forEach(resolveName);
    } catch {
      /* The next presence event or reconnect refreshes the roster. */
    }
  }
  let poll;
  async function sync() {
    clearTimeout(poll);
    const attempt = ++sequence;
    const requestedAt = Date.now();
    try {
      const response = await fetch('/live_quiz/' + config.quizId + '.json', {
        signal: abort.signal,
        cache: 'no-store',
      });
      if (!response.ok) throw new Error();
      const snapshot = await response.json();
      if (abort.signal.aborted || attempt !== sequence) return;
      receive({ meta: 'sync', snapshot, requestedAt });
      poll = setTimeout(sync, ['preparing', 'ready', 'waiting'].includes(snapshot.state) ? 3000 : 12000);
    } catch {
      if (!abort.signal.aborted && attempt === sequence) poll = setTimeout(sync, 3000);
    }
  }
  const listener = {
    message(event) {
      if (event.channel === channel && !abort.signal.aborted) receive(event.message);
    },
    presence(event) {
      if (abort.signal.aborted) return;
      const id = String(event.uuid);
      if (event.action === 'join') {
        occupants.add(id);
        resolveName(id);
      } else if (['leave', 'timeout'].includes(event.action)) occupants.delete(id);
      else {
        syncRoster();
        return;
      }
      ++rosterVersion;
      occupancy = event.occupancy ?? occupants.size;
      publishRoster();
      if (occupancy !== occupants.size) syncRoster();
    },
    status(event) {
      if (abort.signal.aborted) return;
      if (['PNConnectedCategory', 'PNReconnectedCategory', 'PNNetworkUpCategory'].includes(event.category)) {
        receive({ meta: 'connection', message: '' });
        sync();
        syncRoster();
      } else if (
        ['PNNetworkDownCategory', 'PNNetworkIssuesCategory', 'PNUnexpectedDisconnectCategory'].includes(
          event.category,
        )
      ) {
        receive({ meta: 'connection', message: 'Connection interrupted. Reconnecting…' });
      }
    },
  };
  client.addListener(listener);
  client.subscribe({ channels: [channel], withPresence: true });
  sync();
  return {
    submit(n, answer) {
      return post('/record_score', {
        quiz_id: config.quizId,
        question_num: n,
        ...(answer === undefined ? {} : { answer }),
      });
    },
    chat(message) {
      return post('/chat/send.js', { channel, msg_body: message }, 'js');
    },
    toggle() {
      return post('/chat/toggle_channel', { channel });
    },
    close() {
      abort.abort();
      clearTimeout(poll);
      client.removeListener(listener);
      client.unsubscribeAll();
      client.stop();
    },
  };
}
