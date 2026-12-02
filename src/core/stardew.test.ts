import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { lookupLocalItem } from './catalog.ts';
import { formatItemReply } from './formatter.ts';
import { detectIntent, extractItemQueries } from './parser.ts';

void describe('Stardew Valley Devvit Bot', () => {
  void it('extracts deduplicated [[item]] tags and ignores quotes/code blocks', () => {
    const body = [
      '> Mention items with [[Item Name]]',
      'Inline code `[[Melon]]` and ```\n[[Parsnip]]\n```',
      'Compare [[Starfruit]], \\[\\[starfruit\\]\\], and \\[\\[Abigail\\]\\]!',
    ].join('\n');

    assert.deepEqual(extractItemQueries(body), ['Starfruit', 'Abigail']);
  });

  void it('detects !optout and !optin intents', () => {
    assert.equal(detectIntent('Please !optout', []), 'optout');
    assert.equal(detectIntent('!opt-in again', []), 'optin');
    assert.equal(detectIntent('[[Starfruit]]', ['Starfruit']), 'lookup');
  });

  void it('resolves local items, aliases, and plurals without cross-item hijacking', () => {
    assert.equal(lookupLocalItem('starfruit')?.name, 'Starfruit');
    assert.equal(lookupLocalItem('elliot')?.name, 'Elliott');
    assert.equal(lookupLocalItem('pigs')?.name, 'Pig');
    assert.equal(lookupLocalItem('truffle')?.name, 'Truffle');
    assert.equal(lookupLocalItem('apple')?.name, 'Apple');
    assert.equal(lookupLocalItem('nonexistent_item_xyz'), null);
  });

  void it('formats compact Markdown reply with linked title, loved gifts, spoiler trivia, and clean footer', () => {
    const abigail = lookupLocalItem('Abigail');
    assert.ok(abigail);
    const formatted = formatItemReply([abigail]);
    assert.ok(formatted.markdown);
    assert.match(formatted.markdown, /\*\*\[Abigail\]\(https:\/\/stardewvalleywiki\.com\/Abigail\)\*\*/);
    assert.match(formatted.markdown, /\*\*Loved Gifts:\*\*/);
    assert.match(formatted.markdown, />!.*!</);
    assert.match(formatted.markdown, /Summon me in any comment/);
  });
});
