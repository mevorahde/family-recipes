import { parse, type DefaultTreeAdapterTypes } from 'parse5';

// Walk in document order without recursing through deeply nested markup.
export function* structuredData(html: string): Generator<unknown> {
  const pending: DefaultTreeAdapterTypes.Node[] = [parse(html)];
  while (pending.length) {
    const node = pending.pop()!;
    if (!('childNodes' in node)) continue;
    if ('tagName' in node && node.tagName === 'script') {
      const type = node.attrs.find(attr => attr.name === 'type')?.value.trim().toLowerCase();
      if (type !== 'application/ld+json') continue;
      const source = node.childNodes.map(child => 'value' in child ? child.value : '').join('');
      try {
        yield JSON.parse(source);
      } catch {
        // A malformed block should not hide later recipes.
      }
      continue;
    }
    for (let i = node.childNodes.length - 1; i >= 0; i--) pending.push(node.childNodes[i]);
  }
}
