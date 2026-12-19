import { describe, expect, it } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { ChristmasCover } from './ChristmasCover';
import { isChristmasEdition } from './ChristmasTrim';

describe('Christmas edition', () => {
  it('enables the theme only on CaliGuide and loopback hosts', () => {
    for (const host of ['caliguide.org', 'www.caliguide.org', 'localhost', '127.0.0.1', '[::1]']) expect(isChristmasEdition(host)).toBe(true);
    for (const host of ['caliguide.org.example.com', 'app.caliguide.org', 'example.com']) {
      expect(isChristmasEdition(host)).toBe(false);
    }
  });

  it('renders the five localized covers with seasonal resources and the existing navigation', () => {
    for (const [language, title] of [
      ['en', 'Christmas'], ['es', 'Navidad'], ['zh-CN', '圣诞'], ['zh-TW', '聖誕'], ['yue', '聖誕'],
    ] as const) {
      const html = renderToStaticMarkup(<ChristmasCover language={language}><a href="/guides">Browse</a></ChristmasCover>);
      expect(html).toContain(title);
      expect(html).toContain('www.usps.com/holiday/');
      expect(html).toContain('www.dmv.ca.gov/portal/holidays/');
      expect(html).toContain('quickmap.dot.ca.gov');
      expect(html).toContain('href="/guides"');
      expect(html.match(/<details\b/g)).toHaveLength(4);
      for (const day of [17, 18, 19, 25]) expect(html).toContain(`dateTime="2026-12-${day}"`);
      expect(html).toContain('dateTime="2027-01-01"');
      expect(html).toContain('consumer.ftc.gov');
    }
  });
});
