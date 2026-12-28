import test from 'node:test';
import assert from 'node:assert/strict';
import { structuredData } from '../functions/src/structured-data.ts';

test('recipe website import skips unrelated and malformed scripts in document order', () => {
  const html = '<script>42</script><script type="application/ld+json">bad</script>' +
    '<script type="application/ld+json">{"name":"Soup & Bread"}</script>' +
    '<div><script TYPE="APPLICATION/LD+JSON">{"@graph":[{"@type":"Recipe"}]}</script></div>';
  assert.deepEqual([...structuredData(html)], [{ name: 'Soup & Bread' }, { '@graph': [{ '@type': 'Recipe' }] }]);
  assert.deepEqual([...structuredData('<p>No recipe</p>')], []);
});
