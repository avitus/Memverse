import React from 'react';

export function ReviewCard({ card, completeLabel }) {
  const due = card.count > 0;
  const Tag = due ? 'a' : 'section';
  return <Tag className={'review-card' + (due && card.primary ? ' first-due' : '')}
    href={due ? card.path : undefined} aria-label={due ? card.accessibleLabel : undefined}>
    <h2 className="review-count"><strong>{card.value}</strong> <span>{card.dueLabel}</span></h2>
    {due ? <span className={card.primary ? 'heritage-primary' : 'heritage-secondary'}>
      {card.actionLabel} <span aria-hidden="true">→</span>
    </span> : <span className="review-complete">{completeLabel}</span>}
  </Tag>;
}

export function Dashboard({ config }) {
  const { streak, collection } = config;
  return <main className="heritage-review-home">
    <h1>{config.heading}</h1>
    <div className="review-cards">
      {config.cards.map(card => <ReviewCard key={card.kind} card={card} completeLabel={config.completeLabel} />)}
    </div>
    <dl className="practice-summary">
      <div><dt>{streak.label}</dt><dd><strong>{streak.value}</strong> {streak.unit}</dd></div>
      <div><dt>{collection.label}</dt><dd>
        <strong>{collection.value}</strong> {collection.remainingText}
        {collection.total > 0 && <progress value={collection.memorized} max={collection.total} aria-label={collection.label} />}
      </dd></div>
    </dl>
  </main>;
}
