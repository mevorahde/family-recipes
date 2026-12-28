import { suggestRecipeDetails } from './recipe-suggestions.ts';

export interface TextCleanup {
  original: string;
  text: string;
  removedHeaderLines: number;
  removedFooterLines: number;
  removedLogo: boolean;
  corrections: string[];
}

// Deliberately small whole-word dictionary: no fuzzy matching, unit conversion,
// number correction, ingredient substitution, or rewriting family notes.
const spelling: Record<string, string> = {
  defrosed: 'defrosted', defosted: 'defrosted', deforsted: 'defrosted',
  ingrediants: 'ingredients', ingredents: 'ingredients',
  choped: 'chopped', chooped: 'chopped', seasame: 'sesame',
  suger: 'sugar', cinamon: 'cinnamon', cinnimon: 'cinnamon',
  vanila: 'vanilla', brocolli: 'broccoli', brocoli: 'broccoli',
  peices: 'pieces', seperate: 'separate', seperately: 'separately',
  stiring: 'stirring', untill: 'until', minites: 'minutes',
};
const commercial = /\b(?:contents under pressure|read back panel|only in theatres|state farm|insurance|agent|telephone|phone|fax)\b|www\.|https?:\/\/|\b\d{3}[- .]\d{3}[- .]\d{4}\b/i;
const recipeLine = /^(?:#{1,6}\s*)?(?:ingredients?|instructions?|directions?|notes?|source|recipe (?:from|by)|serves|servings|prep|cook)\b|^(?:add|mix|stir|heat|bake|combine|pour|fold|simmer)\b|^\s*[-*•]?\s*(?:\d+[\d/ .¼½¾⅓⅔]*|[¼½¾⅓⅔])\s*(?:c|cups?|tbsp|tbl\.?|tsp|tablespoons?|teaspoons?|oz|ounces?|grams?|eggs?|lbs?|pounds?)\b/i;

export function cleanRecipeText(original: string): TextCleanup {
  const lines = original.split(/\r?\n/);
  let start = 0;
  // Remove a leading block only when it has multiple stationery signals and
  // ends at a recognizable dish title. Do not delete isolated body lines.
  for (let index = 1; index < Math.min(lines.length, 40); index++) {
    const candidate = lines[index].trim();
    if (candidate.length > 120 || recipeLine.test(candidate) || commercial.test(candidate)) continue;
    const detail = suggestRecipeDetails(candidate);
    // A measured ingredient list can identify a recipe even for an unfamiliar title.
    const following = lines.slice(index + 1, index + 6).map(line => line.trim()).filter(Boolean);
    const ingredients = following.filter(line => recipeLine.test(line) && /^[0-9¼½¾⅓⅔]/.test(line));
    if (!detail.title || (!detail.category && (ingredients.length < 2 || following.some(line => commercial.test(line))))) continue;
    const prefix = lines.slice(0, index);
    if (prefix.filter((line) => commercial.test(line)).length >= 2 && !prefix.some((line) => recipeLine.test(line))) {
      start = index;
      break;
    }
  }
  const corrections = new Set<string>();
  let end = lines.length;
  // Only strip a standalone printed slogan at the very end of a recipe.
  const tail = lines.slice(-5).join('\n');
  const footer = tail.match(/(?:^|\n)[ \t]*like a good neighbou?r,?\s+state farm is there[.®™\s]*$/i);
  if (footer && lines.slice(start, -1).some(line => recipeLine.test(line.trim()))) {
    end -= footer[0].trimStart().split('\n').length;
  }
  const body = start || end !== lines.length
    ? lines.slice(start, end).join(original.includes('\r\n') ? '\r\n' : '\n') : original;
  // Compare normalized OCR lines, keeping unrelated whitespace and notes intact.
  const rows = body.split(/\r?\n/);
  const normalized = rows.map(row => row.replace(/[\u200b-\u200d\ufeff]/g, '').trim().replace(/\s+/g, ' '));
  const visible = normalized.flatMap((line, index) => line ? [index] : []);
  const removed = new Set<number>();
  const hasRecipe = normalized.some(line => recipeLine.test(line));
  let removedLogo = false;
  for (let pos = 0; pos < visible.length; pos++) {
    const index = visible[pos];
    const line = normalized[index];
    const next = visible[pos + 1];
    if (hasRecipe && /^state\b/i.test(line)) {
      for (let count = 1; count <= 3 && pos + count <= visible.length; count++) {
        const mark = visible.slice(pos, pos + count).map(i => normalized[i]).join(' ');
        if (!/^state farm[®™ ]+insurance[®™. ]*$/i.test(mark)) continue;
        for (let i = index; i <= visible[pos + count - 1]; i++) removed.add(i);
        removedLogo = true;
        break;
      }
    }
    // Require a detached C before changing an ambiguous handwritten unit.
    if (!/^c\.?$/i.test(normalized[next] ?? '')) continue;
    if (!/^(?:½|1\s*[/⁄]\s*2) ?e\.? (?:margarine|butter|flour|milk|sugar)$/i.test(line)) continue;
    const fixed = line.replace(/ ?e\.? /i, ' c ');
    corrections.add(line + ' → ' + fixed);
    rows[index] = fixed;
    for (let i = index + 1; i <= next; i++) removed.add(i);
  }
  const repaired = removed.size ? rows.filter((_, i) => !removed.has(i)).join(body.includes('\r\n') ? '\r\n' : '\n') : body;
  const text = repaired.replace(/\b[A-Za-z]+\b/g, (word) => {
    const key = word.toLowerCase();
    const replacement = Object.hasOwn(spelling, key) ? spelling[key] : undefined;
    if (!replacement) return word;
    const corrected = word === word.toUpperCase() ? replacement.toUpperCase()
      : /^[A-Z]/.test(word) ? replacement[0].toUpperCase() + replacement.slice(1) : replacement;
    corrections.add(`${word} → ${corrected}`);
    return corrected;
  });
  return { original, text, removedLogo, removedHeaderLines: start, removedFooterLines: lines.length - end, corrections: [...corrections] };
}
