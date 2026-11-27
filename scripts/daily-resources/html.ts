// Bun's built-in HTMLRewriter parses markup without running third-party scripts.
// These minimal interfaces keep the project independent of additional Bun type packages.
interface Element {
  tagName: string;
  getAttribute(name: string): string | null;
  onEndTag(callback: () => void): void;
}
interface Rewriter {
  on(selector: string, handler: { element?(element: Element): void }): Rewriter;
  onDocument(handler: { text(chunk: { text: string }): void }): Rewriter;
  transform(response: Response): Response;
}
export const clean = (text: string) => decode(text).replace(/[\t \r\f\v]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
export function decode(text: string): string {
  const named: { [key: string]: string } = { amp: '&', nbsp: ' ', lt: '<', gt: '>', quot: '"', apos: "'", ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘' };
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, entity: string) => {
    if (!entity.startsWith('#')) return named[entity.toLowerCase()] ?? all;
    const code = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : '\uFFFD';
  });
}
export function plainText(html: string): string {
  return clean(html.replace(/<!--[^]*?-->/g, '').replace(/<(script|style)\b[^>]*>[^]*?<\/\1>/gi, '').replace(/<br\s*\/?\s*>|<\/(?:p|div|li|h[1-6]|tr)>/gi, '\n').replace(/<[^>]*>/g, ''));
}
export async function select(html: string, selector: string, attributes: string[] = []): Promise<Array<{ text: string; attrs: { [key: string]: string | null } }>> {
  const Constructor = (globalThis as unknown as { HTMLRewriter: new () => Rewriter }).HTMLRewriter;
  if (!Constructor) throw new Error('Run this crawler with Bun (HTMLRewriter required)');
  const rows: Array<{ text: string; attrs: { [key: string]: string | null } }> = [];
  const active = new Set<(typeof rows)[number]>();
  const append = (text: string) => active.forEach(row => { row.text += text; });
  await new Constructor().on(selector, { element(element) {
    const row = { text: '', attrs: Object.fromEntries([...new Set(['href', 'alt', 'id', ...attributes])].map(name => [name, element.getAttribute(name)])) };
    rows.push(row);
    if (['img', 'input', 'br', 'meta', 'link', 'hr'].includes(element.tagName)) return;
    active.add(row);
    element.onEndTag(() => active.delete(row));
  } }).on('br', { element() { append('\n'); } }).onDocument({ text(chunk) { append(chunk.text); } }).transform(new Response(html)).text();
  return rows.map(row => ({ ...row, text: clean(row.text) }));
}
