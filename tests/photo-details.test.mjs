import test from 'node:test';
import assert from 'node:assert/strict';
import { photoDetails } from '../src/lib/photo-details.ts';
const blank = {title:'',category:'',tags:'',servings:'',prepTime:'',cookTime:'',source:''};
const mac = 'Mac N Cheese\n- 16 oz. Elbows\n- 4 cups Milk\n- 4 1/2 cups Shredded Cheese\n2021\nMed Heat';
test('photo estimates are labelled and use the pasta amount', () => {
  const result = photoDetails(blank, mac);
  assert.match(result.tags,/macaroni, cheese, pasta/);
  assert.equal(result.servings,'about 8–10');
  assert.equal(result.prepTime,'about 10 minutes');
  assert.equal(result.cookTime,'about 20 minutes');
  assert.equal(result.source,undefined);
});
test('written values and manual edits take priority', () => {
  const result = photoDetails({...blank, tags:'mine'},mac+'\nServes 6\nPrep: 5 minutes\nCook time: 30 minutes');
  assert.equal(result.tags,undefined);
  assert.equal(result.servings,'6');
  assert.equal(result.prepTime,'5 minutes');
  assert.equal(result.cookTime,'30 minutes');
  assert.equal(photoDetails({...blank,servings:'5'},mac).servings,undefined);
});
test('avoids guessing from unrelated amounts and long cooking methods', () => {
  const result = photoDetails(blank,'Slow Cooker Soup\n4 cups water\n2021');
  assert.equal(result.servings,undefined);
  assert.equal(result.cookTime,undefined);
  assert.equal(photoDetails(blank,'Fried Rice\n4 cups cooked, cold rice').servings,'about 4');
});
