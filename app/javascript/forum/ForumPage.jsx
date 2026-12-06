import React from 'react';
import { EngineNodes } from './EngineViews';

function activeSection(config) {
  if (config.page.startsWith('moderation-') || config.page === 'pending-moderation' || ['messageboards-new','messageboard-edit','messageboard-groups-new'].includes(config.page)) return 'moderation';
  if (config.privatePage) return 'private';
  if (config.page === 'preferences') return 'preferences';
  if (config.page === 'unread-topics') return 'unread';
  return 'boards';
}

function Search({ url, label, query = '' }) {
  return <form role="search" className="hf-search" method="get" action={url}>
    <label htmlFor="forum-search">{label}</label><div><input id="forum-search" type="search" name="q" defaultValue={query} placeholder="Find a topic" required />
      <button type="submit" aria-label={label}><svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg></button></div>
  </form>;
}

function Links({ title, links }) {
  if (!links.length) return null;
  return <nav className="hf-rail-block" aria-label={title}><h2>{title}</h2>{links.map(link =>
    <a key={link.url} href={link.url} aria-current={link.current ? 'page' : undefined}>{link.label}<span aria-hidden="true">→</span></a>)}</nav>;
}

function Context({ config, boardLinks, isEditor, hasSearch, isModeration, replyUrl, preferenceNav }) {
  if (config.page === 'preferences' && preferenceNav) return <EngineNodes className="hf-rail-block" nodes={[preferenceNav]} />;
  if (isEditor) return <section className="hf-rail-block"><h2>{config.privatePage ? 'Audience' : 'Forum context'}</h2>
    <p>{config.privatePage ? 'Only the participants can read these messages.' : config.board ? 'Visible to people who can read this board.' : 'Board groups organize related messageboards.'}</p>
    {config.board && <a href={config.board.url}>{config.board.name}</a>}</section>;
  if (isModeration) return <Links title="Board administration" links={config.boardLinks} />;
  return <>
    {hasSearch && <section className="hf-rail-block"><Search label={config.board ? 'Search this board' : 'Search the forum'} url={config.searchUrl} query={config.query} />
      {config.page === 'topic-search-results' && config.board && <a href={config.allSearchUrl+'?'+new URLSearchParams({q:config.query})}>Search all boards</a>}</section>}
    {replyUrl && <section className="hf-rail-block"><h2>Conversation</h2><a href={replyUrl}>Write a reply <span aria-hidden="true">↓</span></a></section>}
    {config.privatePage && <section className="hf-rail-block"><h2>Private conversation</h2><p>Only the participants can read these messages.</p></section>}
    <Links title="Recent conversations" links={config.recentTopics} />
    <Links title={config.board ? 'In this board' : 'Board administration'} links={config.boardLinks} />
    <Links title="Categories" links={config.categoryLinks} />
    {config.page !== 'messageboards-index' && <Links title="Jump to a board" links={boardLinks} />}
  </>;
}

export function ForumPage({ config, body, bridges, crumbs, memberSearch, preferenceNav, replyUrl }) {
  const { page } = config;
  const section = activeSection(config);
  const directory = page === 'messageboards-index';
  const isError = page.startsWith('error-');
  const isModeration = page === 'pending-moderation' || page.startsWith('moderation-');
  const editor = /(?:^|-)new(?:-|_|$)|(?:^|-)edit(?:-|$)/.test(page);
  const search = !config.privatePage && !editor && !isModeration && page !== 'preferences' && !isError;
  return <>
    <nav className="hf-nav" aria-label="Forum navigation">{config.navigation.map(item =>
      <a key={item.key} href={item.url} aria-current={item.key===section?'page':undefined}>{item.label}
        {item.count>0 && <small>{item.count}</small>}</a>)}</nav>
    <header className="hf-heading">
      <div>{!directory && <nav className="hf-crumb" aria-label="Breadcrumb"><a href={config.directory}>Forum</a>
        {crumbs.filter(link=>link.url!==config.directory && link.label!==config.title).map((link,i)=><React.Fragment key={i}><span>/</span><a href={link.url}>{link.label}</a></React.Fragment>)}</nav>}
        <h1 id="forum-heading">{config.title}</h1>{config.description && <p>{config.description}</p>}</div>
      {config.primary && <a className="hf-primary" href={config.primary.url}>{config.primary.label}</a>}
      {directory && <Search label="Search the forum" url={config.searchUrl} />}
    </header>
    <div className={'hf-grid'+(editor?' hf-editor':'')}><section className="hf-content" aria-labelledby="forum-heading">
      {isModeration && <><nav className="hf-tabs" aria-label="Moderation">{config.moderationLinks.map(link=><a key={link.url} href={link.url} aria-current={(page===link.page || page==='moderation-user'&&link.page==='moderation-users')?'page':undefined}>{link.label}</a>)}</nav>
        {memberSearch && <EngineNodes className="hf-member-search" nodes={[memberSearch]}/>}</>}
      {['topics-index', 'private-topics-index', 'topic-search-results', 'unread-topics'].includes(page) &&
        <h2 className="hf-list-heading">{{
          'topics-index': 'Topics', 'private-topics-index': 'Conversations',
          'topic-search-results': 'Matching topics', 'unread-topics': 'Unread conversations'
        }[page]}</h2>}
      {page === 'topics-index' && !body.querySelector('.thredded--topics--topic') &&
        <p className="thredded--empty">{config.primary ? 'No topics yet. Start the first conversation.' : 'No topics yet.'}</p>}
      <EngineNodes nodes={[body]} />
      {isError && <a className="hf-primary" href={config.directory}>Browse boards</a>}
    </section><aside aria-label="Related forum information"><Context config={config} boardLinks={bridges.boardLinks} isEditor={editor} hasSearch={search&&!directory} isModeration={isModeration} replyUrl={replyUrl} preferenceNav={preferenceNav}/></aside></div>
    {bridges.portals}
  </>;
}
