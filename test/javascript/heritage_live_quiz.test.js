import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { QuizRoom } from '../../app/javascript/live_quiz/QuizRoom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { initialRoom, updateRoom } from '../../app/javascript/live_quiz/room';
const initial = initialRoom({ state: 'ready', chatStatus: 'Open' });
const ask = (r, n) => updateRoom(r, { meta: 'question', q_num: n, q_type: 'mcq', time_alloc: 20, now: 1000 });
describe('Heritage quiz event order', () => {
  it('does not reset the timer on duplicate questions or stale reconnect snapshots', () => {
    const r = ask(initial, 8);
    expect(ask(r, 8)).toBe(r);
    expect(updateRoom(r, { meta: 'sync', requestedAt: 500, snapshot: { state: 'finished' } }).phase).toBe(
      'running',
    );
  });
  it('applies delayed grading and reveals to their question without moving the player', () => {
    let r = ask(ask(initial, 8), 9);
    r = updateRoom(r, { meta: 'graded', q_num: 8, result: { status: 'graded', score: 10 } });
    expect(r.questions[8].reveal).toBeNull();
    r = updateRoom(r, { meta: 'answer', q_num: 8, mc_answer: 'b' });
    expect(r.viewed).toBe(9);
    expect(r.questions[9].expired).toBe(false);
    expect(r.questions[8].reveal.mc_answer).toBe('b');
  });
  it('locks a previously recorded answer when reconnecting and accepts published rankings', () => {
    let r = updateRoom(initial, {
      meta: 'sync',
      requestedAt: 100,
      snapshot: {
        state: 'running',
        question: { q_num: 2, q_type: 'reference', time_alloc: 3, submitted: true },
      },
    });
    expect(r.questions[2].result.status).toBe('duplicate');
    r = updateRoom(r, { meta: 'scoreboard', scoreboard: [{ id: '9', name: 'Lydia', score: 20 }] });
    expect(r.scores[0].score).toBe(20);
  });
});

describe('staging rehearsal', () => {
  it('opens the crowded room with the live layout and keeps the transport local', async () => {
    const { rehearsalClient } = await import('../../app/javascript/live_quiz/rehearsal');
    let room = initialRoom({ state: 'ready', chatStatus: 'Closed' });
    const client = rehearsalClient({ total: 25, userId: '9', name: 'Player', sample: 'busy' }, (event) => {
      room = updateRoom(room, event);
    });
    try {
      expect(room.occupancy).toBe(30);
      expect(room.number).toBe(8);
      expect(room.questions[8].data.mc_question.length).toBe(196);
      expect(room.questions[8].data.mc_option_d.length).toBe(206);
      expect(room.questions[8].reveal).toBeNull();
      expect(await client.submit(8, 'b')).toEqual({ status: 'graded', score: 10 });
      expect(await client.submit(8, 'b')).toEqual({ status: 'duplicate' });
      await client.chat('Hello');
      expect(room.messages.at(-1)).toEqual({ name: 'Player', text: 'Hello' });
    } finally {
      client.close();
    }
  });
});

describe('Heritage quiz room', () => {
  let root, receive;
  beforeEach(async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    document.body.innerHTML = '<div id="root"></div>';
    root = createRoot(document.getElementById('root'));
    const config = { state: 'preparing', total: 4, chatStatus: 'Closed', canModerate: true, translation: 'NIV' };
    const connect = (_, listen) => {
      receive = event => act(async () => listen(event));
      return { close() {}, submit: async () => ({}) };
    };
    await act(async () => root.render(React.createElement(QuizRoom, { config, connect })));
  });
  afterEach(async () => { await act(async () => root.unmount()); });

  it('shows a timer only for countdowns and distinguishes empty final standings', async () => {
    expect(document.querySelector('.mq-title').textContent).toContain('Preparing quiz');
    expect(document.querySelector('[role="timer"]')).toBeNull();
    expect(document.querySelector('.mq-empty').textContent).toBe('Waiting for a question');
    expect(document.querySelector('.mq-scores').textContent).toContain('first question closes');
    await receive({ meta: 'sync', requestedAt: Date.now(), snapshot: { state: 'ready', lobbySeconds: 20 } });
    expect(document.querySelector('[role="timer"]').textContent).toContain('Until first question');
    await receive({ meta: 'sync', requestedAt: Date.now(), snapshot: { state: 'finished' } });
    expect(document.querySelector('.mq-title').textContent).toContain('Quiz finished');
    expect(document.querySelector('[role="timer"]')).toBeNull();
    expect(document.querySelector('.mq-scores').textContent).toContain('No scores were recorded');
  });

  it('labels moderation actions and missing earlier questions, and names only available translations', async () => {
    expect(document.querySelector('.mq-chat').textContent).toContain('Open chat');
    await receive({ meta: 'chat_status', status: 'Open' });
    expect(document.querySelector('.mq-chat').textContent).toContain('Close chat');
    await receive({ meta: 'question', q_num: 3, q_type: 'reference', time_alloc: 20, q_passages: { KJV: 'Jesus wept.', ESV: '' } });
    expect(document.querySelector('[aria-label="Question 2, past"]')).not.toBeNull();
    expect(document.querySelector('[aria-label="Question 4, upcoming"]')).not.toBeNull();
    expect(document.querySelector('.mq-empty').textContent).toContain('Available translations: KJV.');
    expect(document.querySelector('.mq-empty a').getAttribute('href')).toBe('/update_profile');
  });
});
