const ITEM_TAG_RE = /\[\[([^[\]\n]{1,64})\]\]/g;
const FENCED_CODE_RE = /```[\s\S]*?```/g;
const INLINE_CODE_RE = /`[^`\n]+`/g;
const BLOCKQUOTE_LINE_RE = /^\s*>.*$/gm;
const OPTOUT_RE = /(?:^|\s)!opt[-_]?out\b/i;
const OPTIN_RE = /(?:^|\s)!opt[-_]?in\b/i;

export type CommentIntent = 'optout' | 'optin' | 'lookup' | 'none';

export function stripIgnoredMarkdown(text: string): string {
  return text
    .replace(FENCED_CODE_RE, ' ')
    .replace(INLINE_CODE_RE, ' ')
    .replace(BLOCKQUOTE_LINE_RE, ' ')
    // Reddit's Rich Text Editor escapes literal brackets as \[ and \]
    .replace(/\\\[/g, '[')
    .replace(/\\\]/g, ']');
}

export function extractItemQueries(text: string): string[] {
  const sanitized = stripIgnoredMarkdown(text);
  const seen = new Set<string>();
  const ordered: string[] = [];

  for (const match of sanitized.matchAll(ITEM_TAG_RE)) {
    const raw = match[1];
    if (!raw) continue;
    const cleaned = raw.trim().replace(/\s+/g, ' ');
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      ordered.push(cleaned);
    }
  }
  return ordered;
}

export function detectIntent(text: string, items: readonly string[]): CommentIntent {
  if (OPTOUT_RE.test(text)) return 'optout';
  if (OPTIN_RE.test(text)) return 'optin';
  if (items.length > 0) return 'lookup';
  return 'none';
}
