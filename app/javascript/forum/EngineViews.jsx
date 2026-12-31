import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Keep Rails-owned nodes intact. In particular, Thredded associates its preview,
// autocomplete, read-state and quote handlers with the original form controls.
export function EngineNodes({ nodes, as: Tag = 'div', ...props }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    ref.current.replaceChildren(...nodes);
  }, [nodes]);
  return <Tag {...props} ref={ref} />;
}

function BoardCard({ board }) {
  return <>
    <span className="hf-board-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M3 5h18v12H9l-5 4v-4H3z"/></svg></span>
    <span className="hf-board-copy"><strong>{board.name}</strong><span>{board.description}</span>
      <small>{[board.locked && 'Locked', board.counts, board.activity].filter(Boolean).join(' · ')}</small>
      {board.unread && <small className="hf-unread">Followed topics with unread posts {board.unread}</small>}
    </span><span className="hf-arrow" aria-hidden="true">→</span>
  </>;
}

function TopicRow({ row }) {
  return <>
    <span className={row.unread ? 'hf-dot is-unread' : 'hf-dot'} aria-hidden="true" />
    <div className="hf-topic-copy"><h3><a href={row.url}>{row.title}</a></h3>
      <div className="hf-meta">{row.states.map(state => <span key={state}>{state}</span>)}
        {row.categories.map(category => <span key={category}>{category}</span>)}
        <EngineNodes as="span" nodes={row.context} /></div>
    </div>
    <div className="hf-number"><span className="thredded--topics--posts-count">{row.count}</span> {row.count === '1' ? 'post' : 'posts'}
      {row.votes && <small>{row.votes}</small>}</div>
    <EngineNodes className="hf-activity" nodes={row.activity} />
    {row.notice.length > 0 && <EngineNodes className="hf-row-notice" nodes={row.notice} />}
  </>;
}

function FormField({ field }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const item = ref.current;
    for (const { name, value } of field.attributes) item.setAttribute(name, value);
    item.append(...field.nodes);
    const error = item.querySelector('.thredded--alert-danger');
    const control = item.querySelector('input:not([type="hidden"]), select, textarea');
    if (error && control?.id) {
      error.id ||= control.id + '-error';
      control.setAttribute('aria-invalid', 'true');
      const ids = [control.getAttribute('aria-describedby'), error.id].filter(Boolean);
      control.setAttribute('aria-describedby', [...new Set(ids)].join(' '));
    }
  }, [field]);
  return <li ref={ref} />;
}

function ConversationPost({ header, message, remainder }) {
  return <>
    <EngineNodes className="hf-post-heading" nodes={[header]} />
    <EngineNodes className="hf-post-message" nodes={[message]} />
    {remainder.length>0 && <EngineNodes className="hf-post-footer" nodes={remainder}/>}
  </>;
}

function ConfirmBlock({ button }) {
  const [confirm, setConfirm] = useState(false);
  const opener = useRef(null);
  const cancel = useRef(null);
  useLayoutEffect(() => { if (confirm) cancel.current.focus(); }, [confirm]);
  return confirm ? <span className="hf-confirm" role="group" aria-label={button.label}>
    <span>{button.label}?</span><button type="submit" name={button.name} value={button.value}>Confirm block</button>
    <button ref={cancel} type="button" onClick={() => { setConfirm(false); requestAnimationFrame(() => opener.current?.focus()); }}>Cancel</button>
  </span> : <button type="button" ref={opener} className="hf-danger" onClick={() => setConfirm(true)}>{button.label}</button>;
}

const value = (element, selector) => element.querySelector(selector)?.textContent.trim() || '';
const matching = (root, selector) => Array.from(root.querySelectorAll(selector))
  .filter(node => !node.closest('.thredded--post--content, [data-thredded-preview-area]'));

export function prepareEngineViews(body) {
  const portals = [];
  function replaceContents(host, component) {
    host.replaceChildren();
    portals.push(createPortal(component, host, String(portals.length)));
  }

  const boardLinks = [];
  matching(body, '.thredded--messageboards-group > a.thredded--messageboard').forEach(link => {
    const name = value(link, '.thredded--messageboard--title');
    if (!name) return;
    const board = {
      name, description: value(link, '.thredded--messageboard--description'),
      counts: value(link, '.thredded--messageboard--meta--counts'),
      activity: value(link, '.thredded--messageboard--byline'),
      unread: value(link, '.thredded--messageboard--unread-followed-topics-count'),
      locked: !!link.querySelector('.thredded--messageboard--meta--locked')
    };
    boardLinks.push({ label: name, url: link.getAttribute('href') });
    link.classList.add('hf-board');
    replaceContents(link, <BoardCard board={board} />);
  });

  matching(body, 'article.thredded--topics--topic').forEach(article => {
    const link = article.querySelector('.thredded--topics--title a');
    if (!link) return;
    const unread = article.classList.contains('thredded--topic-unread');
    const row = {
      unread, url: link.getAttribute('href'), title: link.textContent,
      states: [unread && 'Unread', article.classList.contains('thredded--topic-sticky') && 'Pinned',
        article.classList.contains('thredded--topic-locked') && 'Locked',
        article.classList.contains('thredded--topic-following') && 'Following'].filter(Boolean),
      count: value(article, '.thredded--topics--posts-count'), votes: value(article, '.thredded--topics--vote-badge'),
      categories: Array.from(article.querySelectorAll('.thredded--topics--categories li'), item => item.textContent.trim()),
      context: Array.from(article.querySelectorAll('.thredded--topics--messageboard a, .thredded--topics--participants a, .thredded--topics--author a')),
      activity: Array.from(article.querySelectorAll('.thredded--topics--updated-by time')).slice(-1),
      notice: Array.from(article.querySelectorAll('.thredded--topics--moderation-state'))
    };
    article.classList.add('hf-topic-row');
    replaceContents(article, <TopicRow row={row} />);
  });

  // Turn engine-approved post actions into a keyboard-accessible disclosure.
  // The original quote/edit/delete links retain their URLs and Rails UJS data.
  matching(body, '.thredded--post--dropdown').forEach(menu => {
    const actions = menu.querySelector('.thredded--post--dropdown--actions');
    if (!actions) return;
    menu.className = 'hf-post-menu';
    replaceContents(menu, <details><summary>Post actions</summary><EngineNodes nodes={Array.from(actions.children)} /></details>);
  });

  matching(body, 'article.thredded--post').forEach(article => {
    const header = article.querySelector(':scope > header');
    const message = article.querySelector(':scope > .thredded--post--content');
    if (!header || !message) return;
    const remainder = Array.from(article.children).filter(el => el!==header && el!==message);
    replaceContents(article, <ConversationPost header={header} message={message} remainder={remainder} />);
  });

  matching(body, 'form ul.thredded--form-list').forEach(list => {
    const items = Array.from(list.children);
    if (!items.length || !items.every(item => item.tagName==='LI')) return;
    const fields = items.map(item=>({attributes:Array.from(item.attributes),nodes:Array.from(item.childNodes)}));
    replaceContents(list, fields.map((field,index)=><FormField key={index} field={field}/>));
  });
  matching(body, 'form').forEach(form => {
    if (form.querySelector('input[name="moderation_state"][value="blocked"]')) {
      const submit = form.querySelector('button[type="submit"], button:not([type]), input[type="submit"]');
      if (!submit) return;
      const host = document.createElement('span');
      submit.replaceWith(host);
      replaceContents(host, <ConfirmBlock button={{ label: submit.textContent.trim() || submit.value, value: submit.value, name: submit.name || undefined }} />);
    }
  });
  return { portals, boardLinks };
}
