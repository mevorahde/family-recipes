// Only format measured ingredient lines. Blank lines prevent Markdown from
// including the first instruction or a family note in the last bullet.
const measured = /^(?:\d+(?:\.\d+|(?:\s+\d+)?\/\d+|\s*[¼½¾⅓⅔])?|[¼½¾⅓⅔])\s*(?:cups?|c|oz|ounces?|tsp|tbsp|tbl|tablespoons?|teaspoons?|lbs?|pounds?|grams?|kg|g|ml|eggs?)\b\.?([ \t].*)?$/i;
const name = /^(?:(?:shredded|grated|whole|chopped|cold|warm) )?(?:milk|cheese|flour|butter|sugar|water|cream|salt|onions?)$/i;

export function photoList(text: string) {
  const lines = text.split(/\r?\n/);
  let paired = false;
  for (let i = 0; i < lines.length; i++) {
    const amountOnly = (line: string) => measured.exec(line.trim())?.[1] === undefined && measured.test(line.trim());
    if (!amountOnly(lines[i]) || !lines[i + 1] || !amountOnly(lines[i + 1])) continue;
    // OCR sometimes reads two columns separately with a date between names.
    const last = /^(19|20)\d{2}$/.test(lines[i + 3]?.trim()) ? i + 4 : i + 3;
    if (!name.test(lines[i + 2]?.trim()) || !name.test(lines[last]?.trim())) continue;
    lines[i] += ' ' + lines[i + 2].trim();
    lines[i + 1] += ' ' + lines[last].trim();
    lines.splice(last, 1);
    lines.splice(i + 2, 1);
    paired = true;
  }
  const items = lines.map(line => {
    const match = measured.exec(line.trim());
    return !!match && (!!match[1]?.trim() || /eggs?$/i.test(line.trim()));
  });
  if (!items.includes(true)) return { text, paired };
  const result: string[] = [];
  lines.forEach((line, i) => {
    if (i && items[i] !== items[i - 1] && line.trim() && lines[i - 1].trim() &&
        !/^[-*+]\s/.test((items[i] ? lines[i - 1] : line).trim())) result.push('');
    result.push(items[i] ? '- ' + line.trim() : line);
  });
  return { text: result.join('\n'), paired };
}
