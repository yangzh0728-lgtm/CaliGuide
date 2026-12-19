import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { ChristmasEvents, getChristmasEvents } from './ChristmasEvents';

test('Christmas outings combine activity and region and expire after their final local day', () => {
  expect(getChristmasEvents('all', 'all', '2026-12-01')).toHaveLength(15);
  expect(getChristmasEvents('bay-area', 'skating', '2026-12-01').map(e => e.title)).toEqual(['Union Square Holiday Ice Rink']);
  expect(getChristmasEvents('los-angeles', 'markets', '2026-12-12')).toHaveLength(3);
  expect(getChristmasEvents('los-angeles', 'markets', '2026-12-13')).toHaveLength(2);
  expect(getChristmasEvents('los-angeles', 'markets', '2026-12-14')).toHaveLength(0);
  expect(getChristmasEvents('los-angeles', 'skating', '2026-12-01')).toHaveLength(3);
  expect(getChristmasEvents('los-angeles', 'lights', '2026-12-01')).toHaveLength(4);
  expect(getChristmasEvents('all', 'all', '2027-01-19')).toHaveLength(0);
});
test('the Chinese edition links to organizers and displays activity details', () => {
  const html = renderToStaticMarkup(<ChristmasEvents language="zh-CN" region="all" today="2026-12-01" />);
  expect(html).toContain('滑冰场');
  expect(html).toContain('https://thegrovela.com/events/nightly-snowfall-2/');
  expect(html).toContain('https://www.hoteldel.com/events/skating-by-the-sea/');
});
