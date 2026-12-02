import type { StardewItem } from './catalog';

export const MAX_ITEMS_PER_REPLY = 5;
const MAX_ITEMS_FOR_TRIVIA = 2;
const REPO_URL = 'https://github.com/imjiiio/stardewvalley-devvit-bot';
const FEEDBACK_URL = 'https://stardew-bot-portal.web.app';

export type FormattedReply = {
  markdown: string | null;
  matchedItems: string[];
  truncatedCount: number;
};

function formatQuickFactsLine(raw: string): string {
  const colonIdx = raw.indexOf(':');
  if (colonIdx > 0 && colonIdx <= 24) {
    const label = raw.slice(0, colonIdx).trim();
    const rest = raw.slice(colonIdx + 1).trim();
    return `• **${label}:** ${rest}`;
  }
  return `• **Quick Facts:** ${raw}`;
}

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

  const includeTrivia = sliced.length <= MAX_ITEMS_FOR_TRIVIA;

  const sections = sliced.map((item) => {
    const meta = item.season ? `${item.category} · ${item.season}` : item.category;
    const lines = [`**[${item.name}](${item.wikiUrl})** *(${meta})* — ${item.description}`];
    if (item.quickFacts) {
      lines.push(formatQuickFactsLine(item.quickFacts));
    }
    if (includeTrivia && item.trivia) {
      lines.push(`• **DYK?** >!${item.trivia}!<`);
    }
    return lines.join('  \n');
  });

  let body = sections.join('\n\n---\n\n');
  if (truncatedCount > 0) {
    body += `\n\n*(+${truncatedCount} more item(s) omitted to keep replies concise.)*`;
  }

  const footer =
    '\n\n---\n' +
    `^(Stardew Bot · Summon me in any comment with [[Item Name]], e.g. [[Starfruit]] · [GitHub](${REPO_URL}) · [Suggest / Feedback](${FEEDBACK_URL}))`;

  return {
    markdown: body + footer,
    matchedItems: sliced.map((item) => item.name),
    truncatedCount,
  };
}
