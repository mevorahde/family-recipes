import { emptyDetailSuggestions, type RecipeDetails } from './recipe-suggestions.ts';

// Rough planning estimates for recognizable dishes, separate from transcription.
const profiles = [
  { dish: /\bmac(?:aroni)?\s+(?:and|&|['’]?n['’]?)\s+cheese\b/i, tags: 'macaroni, cheese, pasta, comfort food', prep: 10, cook: 20 },
  { dish: /\bfried rice\b/i, tags: 'rice, stir-fry', prep: 10, cook: 15 },
  { dish: /\b(?:pasta|spaghetti|linguine|penne)\b/i, tags: 'pasta', prep: 10, cook: 20 },
  { dish: /\b(?:soup|chowder)\b/i, tags: 'soup', prep: 15, cook: 35 },
  { dish: /\b(?:pancakes?|waffles?)\b/i, tags: 'breakfast', prep: 10, cook: 15 },
  { dish: /\bcookies?\b/i, tags: 'cookies, baking', prep: 15, cook: 12 },
  { dish: /\b(?:cake|brownies?)\b/i, tags: 'dessert, baking', prep: 15, cook: 30 },
  { dish: /\bcasserole\b/i, tags: 'casserole, baking', prep: 15, cook: 35 },
  { dish: /\bsalad\b/i, tags: 'salad', prep: 15 },
];

export function photoDetails(current: RecipeDetails, text: string) {
  const result = emptyDetailSuggestions(current, text);
  const title = current.title.trim() || result.title || text.trim().split('\n')[0];
  const profile = profiles.find(p => p.dish.test(title));
  if (!current.tags.trim() && !/(?:^|[|;•])\s*tags\s*[:–—-]/im.test(text.replaceAll('**', ''))) {
    const tags = new Set([profile?.tags, result.tags].filter(Boolean).join(', ').split(', ').filter(Boolean));
    for (const word of ['cheese','eggs','chicken','garlic','onions','lemon','vanilla','cinnamon','chocolate','tomatoes','beans','mushrooms']) {
      if (new RegExp('\\b' + word.replace(/s$/, 's?') + '\\b', 'i').test(text)) tags.add(word);
    }
    if (/\b(?:stovetop|wok|skillet|med(?:ium)? heat)\b/i.test(text)) tags.add('stovetop');
    if (tags.size) result.tags = [...tags].slice(0, 8).join(', ');
  }

  // Use whole quantities of a known main ingredient, never an isolated number.
  const pasta = text.match(/^\s*[-*•]?\s*(\d{1,2})\s*oz\.?\s+(?:dry\s+)?(?:elbows?|macaroni|pasta|spaghetti|penne)\b/im);
  const rice = text.match(/^\s*(?:[-*•]|add)?\s*(\d{1,2})\s+cups?\s+(?:(?:cold|cooked|white|brown)[, ]+)*rice\b/im);
  if (!current.servings.trim() && !result.servings && !/\b(?:serves|servings|yield|makes)\b/i.test(text)) {
    if (pasta && /macaroni|mac\b|pasta|spaghetti|penne/i.test(title) && +pasta[1] >= 4) {
      const portions = Math.round(+pasta[1] / 2);
      result.servings = 'about ' + portions + '–' + Math.ceil(+pasta[1] / 1.6);
    } else if (rice && /fried rice/i.test(title) && +rice[1]) result.servings = 'about ' + rice[1];
  }
  if (!profile || /\b(?:overnight|slow cooker|crockpot|marinate|chill|hours?|hrs?)\b/i.test(text)) return result;
  if (!current.prepTime.trim() && !result.prepTime && !/\bprep(?:aration)?\b/i.test(text))
    result.prepTime = 'about ' + profile.prep + ' minutes';
  const timedStep = text.match(/\b(?:bake|simmer|cook|roast)\b[^\n\d]{0,35}(\d+(?:\s*[-–]\s*\d+)?)\s*min(?:ute)?s?\b/i);
  if (!current.cookTime.trim() && !result.cookTime && !/\b(?:cook|cooking|bake) time\b/i.test(text)) {
    const minutes = timedStep?.[1] ?? profile.cook;
    if (minutes) result.cookTime = 'about ' + minutes + ' minutes';
  }
  return result;
}
