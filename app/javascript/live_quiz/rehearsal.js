import { multipleChoice, kjv } from './rehearsalData';

export const rehearsalStates = {
  busy: 'Busy room · Long choices',
  long: 'Long question',
  reference: 'Long reference passage',
  recitation: 'Long recitation',
  warning: 'Final five seconds',
  finish: 'Final question',
};

// Isolated transport for staging, which has no quiz worker. No requests or publications.
export function rehearsalClient(config, receive) {
  const names = [
    'Naomi',
    'Caleb',
    config.name,
    'Lydia',
    'Joel',
    'Grace',
    'Andrew',
    'Ruth',
    'Samuel',
    'Anna',
    'Esther',
    'Peter',
    'Leah',
    'Noah',
    'Miriam',
    'James',
    'Abigail',
    'Nathan',
    'Sarah',
    'David',
    'Phoebe',
    'Luke',
    'Rachel',
    'Simon',
    'Martha',
    'Daniel',
    'Hannah',
    'Philip',
    'Rebekah',
    'Paul',
  ];
  const scores = names.map((name, i) => ({
    id: i === 2 ? config.userId : 'sample-' + i,
    name,
    score: 70 - 10 * (i % 6),
  }));
  const messages = [
    'Good to see everyone!',
    'Just joined the room.',
    'That was a close one.',
    'I remember reading that passage.',
    'Glad I could make it today.',
  ];
  const mcq = multipleChoice.map(([mc_question, mc_option_a, mc_option_b, mc_option_c, mc_option_d]) => ({
    q_type: 'mcq',
    mc_question,
    mc_option_a,
    mc_option_b,
    mc_option_c,
    mc_option_d,
  }));
  const prompts = [
    ...mcq,
    { q_type: 'reference', q_passages: { KJV: kjv[0] } },
    { q_type: 'recitation', q_ref: 'Acts 20:18-24', q_translations: ['KJV'] },
  ];
  const solutions = [
    { mc_answer: 'B' },
    { mc_answer: 'B' },
    { q_ref: 'Isaiah 53:1-12' },
    { q_passages: { KJV: kjv[1] } },
  ];
  const start = { long: 1, reference: 2, recitation: 3 }[config.sample] || 0;
  const first = config.sample === 'finish' ? config.total : Math.min(8, config.total);
  let number = first - 1,
    active,
    answered,
    open,
    messageIndex = 0;
  const timers = [];
  function later(fn, delay) {
    timers.push(setTimeout(fn, delay));
  }
  function standings() {
    receive({
      meta: 'scoreboard',
      scoreboard: scores
        .map((p) => ({ ...p }))
        .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)),
    });
  }
  function ask() {
    number++;
    active = (start + number - first) % prompts.length;
    const duration =
      config.sample === 'warning' || config.sample === 'finish' ? 5 : [59, 32, 25, 180][active];
    answered = false;
    open = true;
    receive({ meta: 'question', q_num: number, time_alloc: duration, ...prompts[active] });
    later(
      () => {
        open = false;
        receive({ meta: 'answer', q_num: number, ...solutions[active] });
        standings();
        if (number < config.total) later(ask, 4000);
        else
          later(
            () =>
              receive({
                meta: 'sync',
                requestedAt: Date.now(),
                snapshot: { state: 'finished', chatStatus: 'Open' },
              }),
            4000,
          );
      },
      (duration + 2) * 1000,
    );
  }
  receive({ meta: 'roster', names, occupancy: names.length });
  receive({ meta: 'chat_status', status: 'Open' });
  names
    .slice(4, 24)
    .forEach((name, i) =>
      receive({ meta: 'chat', data: { user: name, msg: messages[i % messages.length] } }),
    );
  for (let n = 1; n < first; n++) {
    receive({ meta: 'question', q_num: n, ...prompts[n % 2], time_alloc: 0 });
    if (n % 7) {
      receive({ meta: 'draft', q_num: n, answer: n % 3 ? 'b' : 'a' });
      receive({ meta: 'graded', q_num: n, result: { status: 'graded', score: n % 3 ? 10 : 0 } });
    }
    receive({ meta: 'answer', q_num: n, mc_answer: 'B' });
  }
  standings();
  ask();
  const chatTimer = setInterval(() => {
    const i = ++messageIndex;
    receive({ meta: 'chat', data: { user: names[3 + (i % 27)], msg: messages[i % messages.length] } });
  }, 3100);
  return {
    async submit(n, answer) {
      if (!answer) return { status: 'unanswered' };
      if (n !== number || !open) return { status: 'closed' };
      if (answered) return { status: 'duplicate' };
      answered = true;
      const normalize = (value) =>
        value
          .trim()
          .toLowerCase()
          .replace(/[.,;!?]/g, '')
          .replace(/\s+/g, ' ');
      const expected = ['b', 'b', 'Isaiah 53:1-12', kjv[1]][active];
      const score = normalize(answer) === normalize(expected) ? 10 : 0;
      scores[2].score += score;
      return { status: 'graded', score };
    },
    async chat(msg) {
      receive({ meta: 'chat', data: { user: config.name, msg } });
    },
    close() {
      clearInterval(chatTimer);
      timers.forEach(clearTimeout);
    },
  };
}
