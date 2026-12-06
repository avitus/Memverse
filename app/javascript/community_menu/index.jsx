import React, { useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';

function CommunityMenu({ destinations, initiallyOpen }) {
  const details = useRef(null);
  const summary = useRef(null);
  const highlights = destinations.filter(destination => destination.highlight);
  const panelClass = ['community-links', highlights.length && 'with-highlights',
    highlights.length === 2 && 'both-highlights'].filter(Boolean).join(' ');

  useEffect(() => {
    const menu = details.current;
    function closeOutside(event) {
      if (menu.open && !menu.contains(event.target)) menu.open = false;
    }
    function closeOnEscape(event) {
      if (menu.open && event.key === 'Escape') {
        menu.open = false;
        summary.current.focus();
      }
    }
    document.addEventListener('click', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('click', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  return (
    <details ref={details} open={initiallyOpen || undefined} className="heritage-menu community-menu" name="header-menu">
      <summary ref={summary}>
        Community{highlights.length > 0 && <> <span className="community-signal">{highlights[0].highlight.label}</span></>}
      </summary>
      <div className={panelClass}>
        {destinations.map(({ label, href, highlight }) => (
          <section key={href}>
            <a href={href}>{label}</a>
            {highlight && <>
              <small>{highlight.label}</small>
              <a className="community-headline" href={highlight.href}>{highlight.title}</a>
            </>}
          </section>
        ))}
      </div>
    </details>
  );
}

const element = document.getElementById('heritage-community-menu');
if (element) {
  const initiallyOpen = element.querySelector('details').open;
  createRoot(element).render(
    <CommunityMenu destinations={JSON.parse(element.dataset.destinations)} initiallyOpen={initiallyOpen} />
  );
}
