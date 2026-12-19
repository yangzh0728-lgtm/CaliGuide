import React from 'react';

export function isChristmasEdition(hostname: string) {
  return ['caliguide.org', 'www.caliguide.org', 'localhost', '127.0.0.1', '[::1]'].includes(hostname);
}

export function ChristmasTrim({ standalone = false }: { standalone?: boolean }) {
  if (typeof window === 'undefined' || !isChristmasEdition(window.location.hostname)) return null;

  return (
    <div
      aria-hidden="true"
      className={standalone ? 'christmas-trim christmas-trim-standalone' : 'christmas-trim'}
      onPointerMove={event => {
        event.currentTarget.style.setProperty('--lit-at', event.nativeEvent.offsetX + 'px');
      }}
    >
      <span className="christmas-glimmer" />
      <i className="christmas-bauble" />
      <i className="christmas-bauble" />
    </div>
  );
}
