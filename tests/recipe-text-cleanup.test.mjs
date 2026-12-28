import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanRecipeText } from '../src/lib/recipe-text-cleanup.ts';

const header = 'SAMPLE INSURANCE\nPat Sample, Agent\n123 Example Street\nExample City\nPhone 555 010 1234\nwww.example.com\nINSURANCE\n';
test('removes stationery above a recipe and corrects spelling, retaining the complete original', () => {
  const body = 'Fried Rice - made 01-02-20 family favorite\n4 Tbl. Sesame Oil into wok\nAdd 4 beaten eggs\n(defrosed)\nAdd 4 cups cooked, cold rice\nAdd 4 Tbl. + Oyster Sauce';
  const result = cleanRecipeText(header + body);
  assert.equal(result.original,header+body);
  assert.equal(result.text,body.replace('defrosed','defrosted'));
  assert.equal(result.removedHeaderLines,7);
  assert.deepEqual(result.corrections,['defrosed → defrosted']);
});
test('preserves ingredient quantities, units, temperatures, ambiguous OCR, and family notes', () => {
  const text = 'Rice\n1/2 cup\n½ tsp\n4 Tbl. + sauce\n350°F\nCook 10–15 min\nH\nO cups\nMom liked it; defrost before cooking';
  assert.equal(cleanRecipeText(text).text,text);
});
test('only exact known words change and casing is preserved', () => {
  const result = cleanRecipeText('CHOPED onions, Seasame oil, choped eggs. Salt, flower, flowered, constructor, toString.');
  assert.equal(result.text,'CHOPPED onions, Sesame oil, chopped eggs. Salt, flower, flowered, constructor, toString.');
});
test('does not strip a body source or website, or guess a missing title boundary', () => {
  for (const text of ['Family notes\nwww.example.com\nInsurance\nMix gently', 'Fried Rice\nIngredients\n2 eggs\nSource: Insurance community cookbook\nwww.example.com']) {
    assert.equal(cleanRecipeText(text).text,text);
    assert.equal(cleanRecipeText(text).removedHeaderLines,0);
  }
});
test('does not remove recipe ingredients before a later dish name', () => {
  const text = 'Insurance\nwww.example.com\n2 cups flour\nCake';
  assert.equal(cleanRecipeText(text).removedHeaderLines,0);
});
test('empty, clean, and CRLF text retain their original formatting', () => {
  for (const text of ['', 'Rice\r\n\r\n  2 eggs\r\n']) assert.equal(cleanRecipeText(text).text,text);
  assert.equal(cleanRecipeText('Rice\r\n(defrosed)\r\n').text,'Rice\r\n(defrosted)\r\n');
});
test('cleanup is idempotent and lists repeated identical corrections once', () => {
  const first = cleanRecipeText(header+'Fried Rice\nchoped onions\nchoped garlic');
  assert.deepEqual(first.corrections,['choped → chopped']);
  const second = cleanRecipeText(first.text);
  assert.equal(second.text,first.text);
  assert.equal(second.removedHeaderLines,0);
  assert.deepEqual(second.corrections,[]);
});

test('filters packaging and stationery around a handwritten recipe', () => {
  const packaging = 'CRACKER\nAND THE\nFOUR REALMS\nONLY IN THEATRES\n©2018 Disney\nCAUTION: CONTENTS UNDER PRESSURE\nREAD BACK PANEL CAREFULLY\nPRECAUCIÓN:\nCONTENIDO BAJO PRES\nEN LA PARTE POSTERIOR\n';
  const body = 'Mac N Cheese\n2021\n16 oz. Elbows\n½ c Margarine\n½ c Flour\n4 1/2 cups Shredded Cheese\nAdd cheese and stir to melt.';
  const original = packaging + header + body + '\nLike a good neighbor, State Farm is there.®\n';
  const result = cleanRecipeText(original);
  assert.equal(result.text, body);
  assert.equal(result.original, original);
  assert.equal(result.removedFooterLines, 2);
  assert.equal(cleanRecipeText(body).text, body);
});
test('recognizes an unfamiliar title before measured ingredients', () => {
  const body = 'Sunday Special\n1 cup milk\n2 cups flour\nMix gently';
  assert.equal(cleanRecipeText(header + body).text, body);
});

test('removes an interleaved logo and recovers a detached cup abbreviation', () => {
  for (const newline of ['\n', '\r\n']) {
    const raw = 'Mac N Cheese\n16 oz. Elbows\nSTATE FARM\nINSURANCE\n2021\n½ e Margarine\nC\n1/2 c Flour\n1 tsp Salt\n4 cups\n# 1/2 cups\nMilk'.replaceAll('\n', newline);
    const result = cleanRecipeText(raw);
    assert.equal(result.text, raw.replace('STATE FARM'+newline+'INSURANCE'+newline,'').replace('½ e Margarine'+newline+'C','½ c Margarine'));
    assert.equal(result.original,raw);
    assert.equal(result.removedLogo,true);
    assert.deepEqual(result.corrections,['½ e Margarine → ½ c Margarine']);
    assert.equal(cleanRecipeText(result.text).text,result.text);
  }
});
test('preserves sources, ambiguous units and unrelated initials', () => {
  const text = 'Cake\n2 eggs\nSource: State Farm Insurance\n½ e Margarine\n1/2 c Flour\nC\n½ e unknown\nC';
  assert.equal(cleanRecipeText(text).text,text);
});

test('handles OCR spacing and wrapped logos without consuming notes', () => {
  for (const logo of ['STATE FARM\n\nINSURANCE','STATE\nFARM®\nINSURANCE','STATE FARM\u00a0INSURANCE']) {
    const raw = 'Mac N Cheese\n16 oz. Elbows\n'+logo+'\n2021\n½\u00a0e Margarine\n\nC\n1/2 c Flour\nFamily  note';
    const result = cleanRecipeText(raw);
    assert.equal(result.text,'Mac N Cheese\n16 oz. Elbows\n2021\n½ c Margarine\n1/2 c Flour\nFamily  note');
    assert.equal(result.original, raw);
  }
});

import { photoList } from '../src/lib/photo-list.ts';
test('desktop photo review formats ingredients, keeps the year and separates directions', () => {
  const raw = 'Mac N Cheese\n16 oz. Elbows\n½e Margarine\nC\n1/2 c Flour\n1 tsp Salt\n4 cups\n4 1/2 cups\nMilk\n2021\nShredded Cheese\nMelt butter';
  const result = photoList(cleanRecipeText(raw).text);
  assert.equal(result.paired,true);
  assert.equal(result.text,'Mac N Cheese\n\n- 16 oz. Elbows\n- ½ c Margarine\n- 1/2 c Flour\n- 1 tsp Salt\n- 4 cups Milk\n- 4 1/2 cups Shredded Cheese\n\n2021\nMelt butter');
  assert.equal(photoList(result.text).text,result.text);
});
test('leaves uncertain amounts, missing units and instructions alone', () => {
  const raw = '½e Margarine\n4 cups\n# 1/2 cups\nMilk\nShredded Cheese\n1. Stir gently';
  assert.equal(photoList(cleanRecipeText(raw).text).text,raw);
});
