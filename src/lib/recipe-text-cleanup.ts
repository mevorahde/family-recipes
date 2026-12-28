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
  // OCR can insert a logo mid-list. Require the complete standalone mark.
  const withoutLogo = lines.slice(start, end).some(line => recipeLine.test(line.trim()))
    ? body.replace(/^[ \t]*state[ \t]+farm[ \t®™]*(?:\r?\n[ \t]*|[ \t]+)insurance[ \t®™.]*(?:\r?\n|$)/gim, '')
    : body;
  // Recover the detached cup abbreviation only with a matching ingredient line.
  const repaired = withoutLogo.replace(
    /^([ \t]*(?:½|1\/2)[ \t]+)e([ \t]+(?:margarine|butter|flour|milk|sugar)[ \t]*)\r?\n[ \t]*c[ \t]*(?=\r?$)/gim,
    (_, amount, ingredient) => {
      corrections.add((amount + 'e' + ingredient).trim() + ' → ' + (amount + 'c' + ingredient).trim());
      return amount + 'c' + ingredient;
    },
  );
  const text = repaired.replace(/\b[A-Za-z]+\b/g, (word) => {
    const key = word.toLowerCase();
    const replacement = Object.hasOwn(spelling, key) ? spelling[key] : undefined;
    if (!replacement) return word;
    const corrected = word === word.toUpperCase() ? replacement.toUpperCase()
      : /^[A-Z]/.test(word) ? replacement[0].toUpperCase() + replacement.slice(1) : replacement;
    corrections.add(`${word} → ${corrected}`);
    return corrected;
  });
  return { original, text, removedLogo: body !== withoutLogo, removedHeaderLines: start, removedFooterLines: lines.length - end, corrections: [...corrections] };
}
