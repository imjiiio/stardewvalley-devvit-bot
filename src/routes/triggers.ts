import { Hono } from 'hono';
import { reddit, redis } from '@devvit/web/server';
import type {
  OnAppInstallRequest,
  OnCommentSubmitRequest,
  TriggerResponse,
} from '@devvit/web/shared';
import { lookupLocalItem, type StardewItem } from '../core/catalog';
import { formatItemReply } from '../core/formatter';
import { detectIntent, extractItemQueries } from '../core/parser';

const USER_COOLDOWN_SECONDS = 30;
const THREAD_COOLDOWN_SECONDS = 15;
const DEDUP_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

export const triggers = new Hono();

triggers.post('/on-app-install', async (c) => {
  const input = await c.req.json<OnAppInstallRequest>();
  console.log(`Stardew Valley Bot installed on r/${input.subreddit?.name ?? 'unknown'}`);

  return c.json<TriggerResponse>({ status: 'success' }, 200);
});

triggers.post('/on-comment-submit', async (c) => {
  const event = await c.req.json<OnCommentSubmitRequest>();
  const comment = event.comment;
  const authorName = event.author?.name;

  console.log(
    `[onCommentSubmit] id=${comment?.id ?? 'none'} author=${authorName ?? 'none'} body=${(comment?.body ?? '').slice(0, 80)}`
  );

  if (!comment?.id || !comment.body || !authorName) {
    console.log('[onCommentSubmit] skipped: missing id, body, or author');
    return c.json<TriggerResponse>({ status: 'success' }, 200);
  }
  const commentThingId = (
    comment.id.startsWith('t1_') ? comment.id : `t1_${comment.id}`
  ) as `t1_${string}`;

  // 1. Self-reply guard
  const appUser = await reddit.getAppUser();
  if (appUser?.username && authorName.toLowerCase() === appUser.username.toLowerCase()) {
    return c.json<TriggerResponse>({ status: 'success' }, 200);
  }

  const authorKey = authorName.toLowerCase();
  const items = extractItemQueries(comment.body);
  const intent = detectIntent(comment.body, items);

  // 2. Handle !optout / !optin
  if (intent === 'optout') {
    await redis.set(`optout:${authorKey}`, '1');
    console.log(`User u/${authorName} opted out.`);
    return c.json<TriggerResponse>({ status: 'success' }, 200);
  }
  if (intent === 'optin') {
    await redis.del(`optout:${authorKey}`);
    console.log(`User u/${authorName} opted back in.`);
    return c.json<TriggerResponse>({ status: 'success' }, 200);
  }

  if (items.length === 0) {
    return c.json<TriggerResponse>({ status: 'success' }, 200);
  }

  // 3. Guardrails: opt-out, dedup, user cooldown, thread cooldown
  const threadId = comment.postId ?? comment.id;
  const [optedOut, alreadyReplied, userCooldown, threadCooldown] = await Promise.all([
    redis.get(`optout:${authorKey}`),
    redis.get(`replied:${comment.id}`),
    redis.get(`cooldown:user:${authorKey}`),
    redis.get(`cooldown:thread:${threadId}`),
  ]);

  if (optedOut || alreadyReplied || userCooldown || threadCooldown) {
    return c.json<TriggerResponse>({ status: 'success' }, 200);
  }

  // 4. Resolve items against local 199-item JSON catalog (log misses to Redis for curation)
  const resolved: StardewItem[] = [];
  for (const query of items) {
    const local = lookupLocalItem(query);
    if (local) {
      resolved.push(local);
    } else {
      await redis.zIncrBy('missing_items', query.toLowerCase(), 1);
    }
  }

  const formatted = formatItemReply(resolved);
  if (!formatted.markdown) {
    return c.json<TriggerResponse>({ status: 'success' }, 200);
  }

  // 5. Post live reply & record dedup + cooldowns in Redis
  await reddit.submitComment({
    id: commentThingId,
    text: formatted.markdown,
  });

  const nowMs = Date.now();
  await Promise.all([
    redis.set(`replied:${comment.id}`, '1', {
      expiration: new Date(nowMs + DEDUP_TTL_SECONDS * 1000),
    }),
    redis.set(`cooldown:user:${authorKey}`, '1', {
      expiration: new Date(nowMs + USER_COOLDOWN_SECONDS * 1000),
    }),
    redis.set(`cooldown:thread:${threadId}`, '1', {
      expiration: new Date(nowMs + THREAD_COOLDOWN_SECONDS * 1000),
    }),
  ]);

  console.log(`Replied to ${comment.id} (u/${authorName}) with items: ${formatted.matchedItems.join(', ')}`);
  return c.json<TriggerResponse>({ status: 'success' }, 200);
});
