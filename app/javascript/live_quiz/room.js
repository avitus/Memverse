export function initialRoom(config) {
  return {
    phase: config.state,
    number: 0,
    viewed: 0,
    questions: {},
    scores: [],
    messages: [],
    occupancy: 0,
    names: [],
    chatStatus: config.chatStatus,
    connection: '',
    eventAt: 0,
    chatAt: 0,
    lobbyEnd: 0,
  };
}

function changeQuestion(room, number, change) {
  if (!room.questions[number]) return room;
  return { ...room, questions: { ...room.questions, [number]: { ...room.questions[number], ...change } } };
}

function question(room, data, now) {
  const number = Number(data.q_num);
  if (number <= room.number || !['mcq', 'reference', 'recitation'].includes(data.q_type)) return room;
  const entry = {
    data,
    answer: '',
    result: data.submitted ? { status: 'duplicate' } : null,
    error: '',
    deadline: now + Number(data.time_alloc) * 1000,
    expired: false,
    reveal: null,
    pending: false,
  };
  return {
    ...room,
    number,
    viewed: number,
    phase: 'running',
    eventAt: now,
    questions: { ...room.questions, [number]: entry },
  };
}

export function updateRoom(room, event) {
  const now = event.now ?? Date.now();
  const number = Number(event.q_num);
  switch (event.meta) {
    case 'question':
      return question(room, event, now);
    case 'answer':
      return changeQuestion(room, number, { reveal: event, expired: true });
    case 'scoreboard':
      return { ...room, scores: event.scoreboard || [] };
    case 'chat':
      if (!event.data?.msg) return room;
      return { ...room, messages: [...room.messages, { name: event.data.user, text: event.data.msg }] };
    case 'chat_status':
      return { ...room, chatStatus: event.status, chatAt: now };
    case 'connection':
      return { ...room, connection: event.message };
    case 'roster':
      return { ...room, occupancy: event.occupancy, names: event.names };
    case 'view':
      return { ...room, viewed: number };
    case 'draft':
      return changeQuestion(room, number, { answer: event.answer, error: '' });
    case 'sending':
      return changeQuestion(room, number, { pending: true, error: '' });
    case 'graded':
      return changeQuestion(room, number, { result: event.result, pending: false, error: '' });
    case 'error':
      return changeQuestion(room, number, { error: event.message, pending: false });
    case 'expire':
      return changeQuestion(room, number, { expired: true });
    case 'sync': {
      const s = event.snapshot;
      let next = { ...room };
      if (event.requestedAt >= room.chatAt) next.chatStatus = s.chatStatus;
      if (event.requestedAt < room.eventAt) return next;
      if (s.state === 'finished') return { ...next, phase: 'finished', scores: s.scores || room.scores };
      if (s.question) next = question(next, s.question, event.requestedAt);
      if (room.number && ['waiting', 'none'].includes(s.state)) return { ...next, phase: 'finished' };
      if (!next.number) next.phase = s.state;
      if (s.lobbySeconds != null) next.lobbyEnd = event.requestedAt + s.lobbySeconds * 1000;
      return next;
    }
    default:
      return room;
  }
}
