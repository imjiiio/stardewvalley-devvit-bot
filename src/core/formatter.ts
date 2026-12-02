import type { StardewItem } from './catalog';

export const MAX_ITEMS_PER_REPLY = 5;
const REPO_URL = 'https://github.com/imjiiio/stardew-reddit-bot';

export type FormattedReply = {
  markdown: string | null;
  matchedItems: string[];
  truncatedCount: number;
};

export function formatItemReply(
  items: readonly StardewItem[],
  maxItems = MAX_ITEMS_PER_REPLY
): FormattedReply {
  const unique: StardewItem[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (!seen.has(item.name)) {
      seen.add(item.name);
      unique.push(item);
    }
  }

  const truncatedCount = Math.max(0, unique.length - maxItems);
  const sliced = unique.slice(0, maxItems);

  if (sliced.length === 0) {
    return { markdown: null, matchedItems: [], truncatedCount: 0 };
  }

  const sections = sliced.map((item) => {
    const meta = item.season ? `${item.category} · ${item.season}` : item.category;
    const lines = [`**${item.name}** *(${meta})*: ${item.description}`];
    if (item.quickFacts) {
      lines.push(`**Quick Facts:** ${item.quickFacts}`);
    }
    if (item.trivia) {
      lines.push(`**DYK?:** >!${item.trivia}!<`);
    }
    lines.push(`Wiki: [${item.name}](${item.wikiUrl})`);
    return lines.join('\n\n');
  });

  let body = sections.join('\n\n---\n\n');
  if (truncatedCount > 0) {
    body += `\n\n*(+${truncatedCount} more item(s) omitted to keep replies concise.)*`;
  }

  const footer =
    '\n\n---\n' +
    `^(I'm a Stardew Valley lookup bot! Mention items with \`[[Item Name]]\` · [GitHub](${REPO_URL}) · reply \`!optout\` to opt out.)`;

  return {
    markdown: body + footer,
    matchedItems: sliced.map((item) => item.name),
    truncatedCount,
  };
}
