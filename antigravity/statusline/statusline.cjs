#!/usr/bin/env node
// Antigravity CLI (agy) status line, matching the Claude Code one in ~/.claude/statusline.cjs:
//   "<model> | Context: 35 | Session: <5h used %>/<weekly left %> | Reset: <minutes>"
// Reads agy's status line JSON object from stdin.
//
// Quota is account-wide, but each agy process only learns new values from its own requests. So
// every process writes what it saw to a shared file, and every refresh shows the freshest values
// any process has seen: usage in another window shows up here within one refresh.

const fs = require('fs');
const path = require('path');

const SHARED_FILE = path.join(__dirname, 'usage.json');

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => (raw += chunk));
process.stdin.on('end', () => {
  try { fs.writeFileSync(path.join(__dirname, 'last-input.json'), raw); } catch {}
  let data = {};
  try {
    data = JSON.parse(raw);
  } catch {
    return;
  }

  const model = data.model?.display_name || data.model?.id || 'unknown model';
  const context = toPercent(data.context_window?.used_percentage);

  // agy reports quota per family: "gemini-5h"/"gemini-weekly" for Gemini models and
  // "3p-5h"/"3p-weekly" for third-party ones. Show the family of the current model.
  const family = /gemini/i.test(model) ? 'gemini' : '3p';
  const quota = shareQuota(data.quota);
  const fiveHour = quota[`${family}-5h`];
  const weekly = quota[`${family}-weekly`];

  const fiveHourLeft = toPercent(fractionToPercent(fiveHour?.remaining_fraction));
  const session = fiveHourLeft === null ? null : 100 - fiveHourLeft;
  const weekLeft = toPercent(fractionToPercent(weekly?.remaining_fraction));
  // reset_time rather than reset_in_seconds: the payload may be re-rendered later, and only
  // the absolute time stays correct.
  const reset = minutesUntil(fiveHour?.reset_time);

  process.stdout.write(
    [
      model,
      `Context: ${context ?? '--'}`,
      `Session: ${session ?? '--'}/${weekLeft ?? '--'}`,
      `Reset: ${reset ?? '--'}`,
    ].join(' | '),
  );
});

/** Merges this process's quota into the shared file and returns the merged view. */
function shareQuota(own) {
  let shared = {};
  try {
    shared = JSON.parse(fs.readFileSync(SHARED_FILE, 'utf8'));
  } catch {
    // Missing or half-written file: start from this process's values.
  }
  const merged = {};
  for (const key of new Set([...Object.keys(shared), ...Object.keys(own ?? {})])) {
    const freshest = freshestWindow(shared[key], own?.[key]);
    if (freshest) merged[key] = freshest;
  }
  if (JSON.stringify(merged) !== JSON.stringify(shared)) {
    try {
      // Write then rename, so a concurrent reader never sees a partial file.
      const temp = `${SHARED_FILE}.${process.pid}.tmp`;
      fs.writeFileSync(temp, JSON.stringify(merged));
      fs.renameSync(temp, SHARED_FILE);
    } catch {
      // The status line still shows the merged values; sharing just waits for the next refresh.
    }
  }
  return merged;
}

/**
 * Picks the freshest of two snapshots of one quota window without needing a timestamp: a later
 * reset_time is a newer window, and within the same window the remaining fraction only shrinks,
 * so the lower one is the more recent. A window that has already reset is dropped.
 */
function freshestWindow(a, b) {
  const candidates = [a, b].filter(
    (w) => w && Date.parse(w.reset_time) > Date.now() && fractionToPercent(w.remaining_fraction) !== null,
  );
  if (candidates.length === 0) return undefined;
  return candidates.reduce((best, w) => {
    const bestReset = Date.parse(best.reset_time);
    const reset = Date.parse(w.reset_time);
    // Resets within a minute of each other are the same window (the server may round).
    if (Math.abs(reset - bestReset) > 60_000) return reset > bestReset ? w : best;
    return Number(w.remaining_fraction) < Number(best.remaining_fraction) ? w : best;
  });
}

function fractionToPercent(fraction) {
  const n = Number(fraction);
  return fraction === null || fraction === undefined || !Number.isFinite(n) ? null : n * 100;
}

function minutesUntil(resetTime) {
  if (!resetTime) return null;
  const resetMs = Date.parse(resetTime);
  if (!Number.isFinite(resetMs)) return null;
  return Math.max(0, Math.ceil((resetMs - Date.now()) / 60000));
}

function toPercent(value) {
  const n = Number(value);
  if (value === null || value === undefined || !Number.isFinite(n)) return null;
  return Math.round(Math.min(Math.max(n, 0), 100));
}
