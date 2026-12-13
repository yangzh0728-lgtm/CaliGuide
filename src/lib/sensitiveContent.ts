const patterns = [
  { label: 'SSN', pattern: /\b\d{3}[- ]\d{2}[- ]\d{4}\b/g },
  { label: 'A-Number', pattern: /\bA[- ]?\d{8,9}\b/gi },
  { label: 'USCIS', pattern: /\b[A-Z]{3}\d{10}\b/gi },
];
export function findSensitiveNumbers(text: string) {
  return patterns.filter(({ pattern }) => new RegExp(pattern).test(text)).map(({ label }) => label);
}
export function redactSensitiveNumbers(text: string) {
  return patterns.reduce((value, { label, pattern }) => value.replace(new RegExp(pattern), `[${label} •••]`), text);
}
