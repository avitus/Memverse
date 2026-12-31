import React, { memo, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { initialRoom, updateRoom } from './room';

const letters = ['a', 'b', 'c', 'd'];
const secondsLeft = (end, now) => Math.max(0, Math.ceil((end - now) / 1000));
const clock = (seconds) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');

const Scores = memo(function Scores({ scores, userId, finished }) {
  const list = useRef(null);
  let rank = 0;
  const rows = scores.map((row, index) => {
    if (!index || Number(row.score) !== Number(scores[index - 1].score)) rank = index + 1;
    return { ...row, rank };
  });
  const own = rows.find((p) => String(p.id) === userId);
  function findPlayer() {
    const entry = list.current?.querySelector('[aria-current="true"]');
    if (entry)
      list.current.scrollTop +=
        entry.getBoundingClientRect().top -
        list.current.getBoundingClientRect().top -
        list.current.clientHeight / 2;
  }
  return (
    <section className="mq-scores">
      <header>
        <h2>{finished ? 'Final standings' : 'Scoreboard'}</h2>
        <small>Pts</small>
      </header>
      {rows.length ? (
        <ol ref={list} tabIndex={0} aria-label="Player scores">
          {rows.map((row) => (
            <li key={row.id ?? row.name} aria-current={String(row.id) === userId || undefined}>
              <small>{row.rank}</small>
              <span>{row.name}</span>
              <b>{row.score}</b>
            </li>
          ))}
        </ol>
      ) : (
        <p>{finished ? 'No scores were recorded' : 'Scores appear after the first question closes.'}</p>
      )}
      {own && (
        <button className="mq-own" onClick={findPlayer}>
          Your rank <b>#{own.rank}</b>
          <span>{own.score} pts</span>
        </button>
      )}
    </section>
  );
});

const Chat = memo(function Chat({ messages, chatStatus, client, moderate }) {
  const stream = useRef(null),
    follow = useRef(true),
    previous = useRef(0);
  const [draft, setDraft] = useState(''),
    [sending, setSending] = useState(false),
    [error, setError] = useState(''),
    [unread, setUnread] = useState(0);
  const open = chatStatus?.toLowerCase() === 'open';
  function latest() {
    follow.current = true;
    setUnread(0);
    if (stream.current) stream.current.scrollTop = stream.current.scrollHeight;
  }
  useLayoutEffect(() => {
    const count = messages.length,
      delta = count - previous.current;
    previous.current = count;
    if (follow.current) latest();
    else if (delta) setUnread((n) => n + delta);
  }, [messages.length]);
  async function send(e) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !open || sending || !client.current) return;
    setSending(true);
    setError('');
    try {
      await client.current.chat(text);
      setDraft((value) => (value.trim() === text ? '' : value));
      latest();
    } catch {
      setError('Message could not be sent. Try again.');
    } finally {
      setSending(false);
    }
  }
  return (
    <section className="mq-chat">
      <header>
        <h2>Quiz chat</h2>
        <small>{open ? 'Open' : 'Closed'}</small>
      </header>
      {moderate && (
        <button
          onClick={async () => {
            try {
              await client.current.toggle();
            } catch {
              setError('Could not change chat status.');
            }
          }}
        >
          {open ? 'Close chat' : 'Open chat'}
        </button>
      )}
      <div
        className="mq-stream"
        tabIndex={0}
        role="log"
        aria-label="Quiz conversation"
        aria-live="off"
        ref={stream}
        onScroll={(e) => {
          const el = e.currentTarget;
          follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
          if (follow.current) setUnread(0);
        }}
      >
        {messages.map((m, i) => (
          <p key={i}>
            <b>{m.name}</b>
            {m.text}
          </p>
        ))}
      </div>
      {unread > 0 && (
        <button onClick={latest}>
          {unread} new {unread === 1 ? 'message' : 'messages'} ↓
        </button>
      )}
      {error && <small role="status">{error}</small>}
      <form onSubmit={send}>
        <input
          aria-label="Chat message"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={!open}
          placeholder={open ? 'Message the room…' : 'Chat is closed'}
        />
        <button className="heritage-primary" disabled={!open || !draft.trim() || sending}>
          Send
        </button>
      </form>
    </section>
  );
});

function Question({ entry, number, config, canAnswer, dispatch, submit }) {
  const reader = useRef(null);
  useLayoutEffect(() => {
    if (reader.current) reader.current.scrollTop = 0;
  }, [number]);
  if (!entry)
    return (
      <section className="mq-question mq-empty">
        <h2>Waiting for a question</h2>
      </section>
    );
  const { data, reveal, result, pending, error } = entry,
    kind = data.q_type;
  const prompt =
    kind === 'mcq'
      ? data.mc_question
      : kind === 'reference'
        ? data.q_passages?.[config.translation]
        : data.q_ref;
  const solution =
    reveal && (kind === 'reference' ? reveal.q_ref : kind === 'recitation' && reveal.q_passages?.[config.translation]);
  function draft(answer) {
    dispatch({ meta: 'draft', q_num: number, answer });
  }
  const feedback = result
    ? window.liveQuizFeedback(result, true)
    : entry.expired && !pending
      ? 'Time’s up. No points awarded.'
      : '';
  // Older live workers publish a recitation reference without translation metadata.
  const translations = data.q_translations ?? (data.q_passages
    ? Object.keys(data.q_passages).filter((code) => data.q_passages[code]?.trim())
    : ['NAS', 'NKJ', 'KJV', 'ESV', 'NIV', 'NNV']);
  if (kind !== 'mcq' && (!translations.includes(config.translation) || !prompt)) {
    return (
      <section className="mq-question mq-empty">
        <h2>Choose a supported translation</h2>
        <p>
          {translations.length ? 'Available translations: ' + translations.join(', ') + '.' : 'No translations are available for this question.'}{' '}
          <a href="/update_profile">Update your profile</a> and rejoin.
        </p>
      </section>
    );
  }
  return (
    <section className="mq-question">
      <header>
        <strong>Question {number}</strong>
        <small>
          {{ mcq: 'Multiple choice', reference: 'Bible reference', recitation: 'Verse recitation' }[kind]}
        </small>
      </header>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="mq-reading" ref={reader} tabIndex={0} aria-label="Question and choices">
          <h2>{prompt}</h2>
          {kind === 'mcq' && (
            <fieldset disabled={!canAnswer || pending}>
              <legend className="mq-sr">Choose an answer</legend>
              {letters.map((letter) => (
                <label key={letter} className={reveal?.mc_answer?.toLowerCase() === letter ? 'mq-right' : ''}>
                  <input
                    type="radio"
                    name="choice"
                    value={letter}
                    checked={entry.answer === letter}
                    onChange={() => draft(letter)}
                  />
                  <b>{letter.toUpperCase()}</b>
                  <span>{data['mc_option_' + letter]}</span>
                  {reveal?.mc_answer?.toLowerCase() === letter && <small>Correct</small>}
                </label>
              ))}
            </fieldset>
          )}
          {solution && (
            <p className="mq-solution">
              <strong>Correct answer</strong>
              {solution}
            </p>
          )}
        </div>
        <div className="mq-controls">
          {kind !== 'mcq' && (
            <label>
              {kind === 'reference' ? 'Enter the reference' : 'Recite the verse · ' + config.translation}
              {kind === 'reference' ? (
                <input
                  value={entry.answer}
                  disabled={!canAnswer || pending}
                  onChange={(e) => draft(e.target.value)}
                />
              ) : (
                <textarea
                  rows={3}
                  value={entry.answer}
                  disabled={!canAnswer || pending}
                  onChange={(e) => draft(e.target.value)}
                />
              )}
            </label>
          )}
          {(feedback || error) && <p role="status">{error || feedback}</p>}
          {canAnswer && (
            <button className="heritage-primary" disabled={pending}>
              {pending ? 'Sending…' : error ? 'Try again' : 'Submit answer'}
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

export function QuizRoom({ config, connect }) {
  const [room, dispatch] = useReducer(updateRoom, config, initialRoom);
  const [now, setNow] = useState(Date.now),
    [roster, showRoster] = useState(false);
  const client = useRef(null),
    submitted = useRef(new Set()),
    expired = useRef(new Set());
  useEffect(() => {
    client.current = connect(config, (event) => dispatch({ ...event, now: Date.now() }));
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => {
      clearInterval(timer);
      client.current?.close();
      client.current = null;
    };
  }, [config, connect]);
  const active = room.questions[room.number],
    viewed = room.questions[room.viewed];
  const remaining = active ? secondsLeft(active.deadline, now) : secondsLeft(room.lobbyEnd, now);
  const finished = room.phase === 'finished';
  function expire(number) {
    if (!number || expired.current.has(number)) return;
    expired.current.add(number);
    dispatch({ meta: 'expire', q_num: number });
    if (!submitted.current.has(number) && !room.questions[number]?.result)
      client.current?.submit(number).catch(() => {
        dispatch({ meta: 'error', q_num: number, message: 'Could not register this unanswered question.' });
      });
  }
  useEffect(() => {
    if (active && (remaining === 0 || active.reveal || finished)) expire(room.number);
  }, [room.number, remaining, active?.reveal, finished]);
  const canAnswer =
    !!active &&
    room.viewed === room.number &&
    !active.result &&
    !active.expired &&
    !active.reveal &&
    !finished &&
    remaining > 0;
  async function submit() {
    const n = room.number;
    if (!canAnswer || submitted.current.has(n) || !client.current) return;
    if (Date.now() >= active.deadline) {
      expire(n);
      return;
    }
    const problem = window.liveQuizAnswerProblem(active.data.q_type, active.answer, true);
    if (problem) {
      dispatch({ meta: 'error', q_num: n, message: problem });
      return;
    }
    submitted.current.add(n);
    dispatch({ meta: 'sending', q_num: n });
    try {
      const result = await client.current.submit(n, active.answer);
      dispatch({ meta: 'graded', q_num: n, result });
    } catch {
      submitted.current.delete(n);
      dispatch({ meta: 'error', q_num: n, message: 'Your answer could not be recorded. Please try again.' });
    }
  }
  const status = finished
    ? 'Quiz finished'
    : room.phase === 'preparing'
      ? 'Preparing quiz'
      : room.phase === 'ready'
        ? 'Lobby'
        : 'Live';
  const countdown = !finished && !active?.expired && !active?.reveal && remaining > 0;
  const clockLabel = !active
    ? 'Until first question'
    : room.number === config.total
      ? 'Until quiz ends'
      : 'Answer window';
  return (
    <div className="mq-room">
      <div className="mq-title">
        <div>
          <h1>{config.title}</h1>
          <small>{config.rehearsal && 'Staging rehearsal · '}{status}</small>
        </div>
        <div className="mq-presence">
          <button aria-expanded={roster} onClick={() => showRoster(!roster)}>
            {room.occupancy} participants
          </button>
          {roster && (
            <ul>
              {room.names.length ? (
                room.names.map((n, i) => <li key={i}>{n}</li>)
              ) : (
                <li>No participants yet</li>
              )}
            </ul>
          )}
        </div>
      </div>
      {room.connection && <p role="status">{room.connection}</p>}
      <div className="mq-grid">
        {countdown && (
          <div role="timer" className={'mq-timer' + (active && remaining <= 5 ? ' mq-urgent' : '')}>
            <b>{clock(remaining)}</b>
            <small>{clockLabel}</small>
          </div>
        )}
        <section className="mq-map">
          <header>
            <h2>Questions</h2>
            <small>
              {room.number} / {config.total}
            </small>
          </header>
          <div>
            {Array.from({ length: config.total }, (_, i) => {
              const n = i + 1,
                q = room.questions[n],
                marked = q?.result?.status === 'graded',
                current = n === room.viewed;
              const state = marked
                ? q.result.score === 10
                  ? 'correct'
                  : q.result.score > 0
                    ? 'partial'
                    : 'incorrect'
                : q?.expired
                  ? 'unanswered'
                  : n === room.number
                    ? 'current'
                    : n < room.number || finished
                      ? 'past'
                      : 'upcoming';
              const available =
                (marked || (n === room.number && q?.expired)) &&
                (active?.result || active?.expired || finished);
              return (
                <button
                  type="button"
                  key={n}
                  className={'mq-dot ' + state}
                  aria-label={'Question ' + n + ', ' + state}
                  aria-current={current ? 'step' : undefined}
                  disabled={!available}
                  onClick={() => dispatch({ meta: 'view', q_num: n })}
                >
                  {n}
                </button>
              );
            })}
          </div>
        </section>
        <Scores scores={room.scores} userId={config.userId} finished={finished} />
        <Question
          entry={viewed}
          number={room.viewed}
          config={config}
          canAnswer={canAnswer}
          submit={submit}
          dispatch={dispatch}
        />
        <Chat
          messages={room.messages}
          chatStatus={room.chatStatus}
          client={client}
          moderate={config.canModerate && !config.rehearsal}
        />
      </div>
    </div>
  );
}
