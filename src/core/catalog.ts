import rawDatabase from '../data/stardew_database.json' with { type: 'json' };

export type StardewItem = {
  name: string;
  category: string;
  season: string;
  description: string;
  trivia: string;
  quickFacts: string;
  aliases: string[];
  wikiUrl: string;
  source: 'local' | 'wiki';
};

type RawJsonEntry = {
  item: string;
  category?: string;
  season?: string;
  description?: string;
  trivia?: string;
  quick_facts?: string;
  aliases?: string[];
};

const WIKI_BASE_URL = 'https://stardewvalleywiki.com/';
const WIKI_API_URL = 'https://stardewvalleywiki.com/mediawiki/api.php';

export function normalizeKey(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function generateWikiUrl(itemName: string): string {
  const slug = encodeURIComponent(itemName.trim().replace(/ /g, '_')).replace(/%27/g, "'");
  return `${WIKI_BASE_URL}${slug}`;
}

function buildLocalIndex(): Map<string, StardewItem> {
  const index = new Map<string, StardewItem>();
  for (const entry of rawDatabase as RawJsonEntry[]) {
    const name = entry.item.trim();
    const item: StardewItem = {
      name,
      category: (entry.category ?? 'General').trim(),
      season: (entry.season ?? 'All').trim(),
      description: (entry.description ?? 'No description available.').trim(),
      trivia: (entry.trivia ?? '').trim(),
      quickFacts: (entry.quick_facts ?? '').trim(),
      aliases: (entry.aliases ?? []).map((a) => a.trim()).filter(Boolean),
      wikiUrl: generateWikiUrl(name),
      source: 'local',
    };
    index.set(normalizeKey(name), item);
    for (const alias of item.aliases) {
      const norm = normalizeKey(alias);
      if (norm && !index.has(norm)) {
        index.set(norm, item);
      }
    }
  }
  return index;
}

const LOCAL_INDEX = buildLocalIndex();

export function lookupLocalItem(query: string): StardewItem | null {
  const key = normalizeKey(query);
  if (!key) return null;

  const exact = LOCAL_INDEX.get(key);
  if (exact) return exact;

  if (key.endsWith('s')) {
    const singular = LOCAL_INDEX.get(key.slice(0, -1));
    if (singular) return singular;
  }

  return null;
}

function cleanExtract(rawText: string, maxChars = 280): string {
  const text = rawText.replace(/\s+/g, ' ').trim();
  if (!text) return '';
  if (text.length <= maxChars) return text;
  const clipped = text.slice(0, maxChars).replace(/\s+\S*$/, '').replace(/[,;:\s]+$/, '');
  return `${clipped}...`;
}

type WikiApiResponse = {
  query?: {
    pages?: Array<{
      ns?: number;
      missing?: boolean;
      invalid?: boolean;
      title?: string;
      extract?: string;
      fullurl?: string;
      pageprops?: Record<string, string>;
    }>;
  };
};

export async function fetchWikiItem(query: string): Promise<StardewItem | null> {
  const cleaned = query.trim().replace(/\s+/g, ' ');
  if (!cleaned) return null;

  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    redirects: '1',
    prop: 'extracts|pageprops|info',
    exintro: '1',
    explaintext: '1',
    exsentences: '2',
    inprop: 'url',
    titles: cleaned,
  });

  try {
    const response = await fetch(`${WIKI_API_URL}?${params.toString()}`, {
      headers: {
        'User-Agent': 'StardewValleyBot/2.0 (Devvit App; https://github.com/imjiiio/stardew-reddit-bot)',
      },
    });
    if (!response.ok) return null;

    const payload = (await response.json()) as WikiApiResponse;
    const page = payload.query?.pages?.[0];
    if (!page || page.missing || page.invalid) return null;
    if ((page.ns ?? 0) !== 0) return null;
    if (page.pageprops && 'disambiguation' in page.pageprops) return null;

    const title = (page.title ?? cleaned).trim();
    const description = cleanExtract(page.extract ?? '');
    if (!description) return null;

    return {
      name: title,
      category: 'Wiki Lookup',
      season: '',
      description,
      trivia: '',
      quickFacts: '',
      aliases: [],
      wikiUrl: page.fullurl ?? generateWikiUrl(title),
      source: 'wiki',
    };
  } catch (err) {
    console.warn(`Stardew Wiki API fetch failed for "${cleaned}":`, err);
    return null;
  }
}
