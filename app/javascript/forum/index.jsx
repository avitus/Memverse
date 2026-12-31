import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { ForumPage } from './ForumPage';
import { prepareEngineViews } from './EngineViews';

export function mountForum(root) {
  const fallback = root.parentElement.querySelector('[data-forum-fallback]');
  if (!fallback) return;
  const config = JSON.parse(root.dataset.config);
  const body = fallback.querySelector('[data-forum-body]');
  const crumbs = Array.from(fallback.querySelectorAll('.thredded--navigation-breadcrumbs a'), a => ({
    label: a.textContent.trim(), url: a.getAttribute('href')
  }));
  const memberSearch = fallback.querySelector('.thredded--moderation-navigation form');
  memberSearch?.classList.remove('thredded--navigation--search', 'thredded--navigation--search--right', 'thredded--form');
  const preferenceNav = body.querySelector('.thredded--preferences--messageboards-nav');
  const reply = body.querySelector('.thredded--topic form[data-thredded-post-form]');
  if (reply) reply.id ||= 'forum-reply';
  const replyUrl = reply ? '#' + reply.id : null;
  // Board administration links are already in the permission-scoped rail.
  body.querySelector('.thredded--messageboards--actions')?.remove();
  if (['moderation-user', 'moderation-activity'].includes(config.page)) {
    const heading = body.querySelector('.thredded--main-section > h1');
    if (heading?.textContent.trim().toLowerCase() === config.title.toLowerCase()) {
      const avatar = heading.querySelector('img');
      if (avatar) heading.before(avatar);
      heading.remove();
    }
  }
  if (config.page==='topic-show' || config.page==='private-topic-show') {
    const title = body.querySelector('.thredded--topic-header--title');
    const voting = title?.querySelector('.thredded-voting');
    if (voting) title.before(voting);
    title?.remove();
  }
  if (config.primary) {
    const compact = body.querySelector('form.thredded--is-compact');
    if (compact && !compact.querySelector('.thredded--alert-danger')) compact.remove();
  }
  const bridges = prepareEngineViews(body);
  // Mount before Thredded initializes autocompletion, preview and read tracking.
  flushSync(() => createRoot(root).render(<ForumPage config={config} body={body} bridges={bridges}
    crumbs={crumbs} memberSearch={memberSearch} preferenceNav={preferenceNav} replyUrl={replyUrl}/>));
  fallback.remove();
}
const root = document.getElementById('heritage-forum');
if (root) mountForum(root);
