import { expect, test } from 'bun:test';
import { findSensitiveNumbers, redactSensitiveNumbers } from './sensitiveContent';
test('detects sensitive identifiers and removes every occurrence without modifying ordinary questions', () => {
  const text = '123-45-6789, 123 45 6789, A123456789 and IOE1234567890';
  expect(findSensitiveNumbers(text)).toEqual(['SSN', 'A-Number', 'USCIS']);
  const redacted = redactSensitiveNumbers(text);
  expect(findSensitiveNumbers(redacted)).toEqual([]);
  expect(redacted).not.toContain('123456789');
  expect(redactSensitiveNumbers('REAL ID documents?')).toBe('REAL ID documents?');
});
