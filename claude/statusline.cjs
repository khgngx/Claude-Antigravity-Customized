#!/usr/bin/env node
// Prints usage info for the Claude Code status line, e.g. "Context: 35% | Session: 12%".
// Reads the status line JSON object from stdin.
//
// Session/Reset are account-wide, but a session only learns new values from its own API
// responses. So every session writes what it saw to a shared file, and every refresh shows the
// freshest values any session has seen: usage typed in another window shows up here within one
// refresh, even while this session is idle.

const fs = require('fs');
const os = require('os');
const path = require('path');

const SHARED_FILE = path.join(os.homedir(), '.claude', 'statusline-usage.json');

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => (raw += chunk));
process.stdin.on('end', () => {
  let data = {};
  try {
    data = JSON.parse(raw);
  } catch {
    return;
  }

  // Read from the live payload on every refresh, so it follows /model switches.
  const model = data.model?.display_name || data.model?.id || 'unknown model';

  const context = contextPercent(data.context_window);

  const limits = shareRateLimits(data.rate_limits);

  // "Session" is the 5-hour rate limit window; only present for subscription plans, and only
  // after the first API response. Show "--" rather than hiding the label when it is missing.
  const session = toPercent(limits.five_hour?.used_percentage);
  const reset = minutesUntil(limits.five_hour?.resets_at);

  // What is still left of the 7-day window (100 - used), shown after the 5-hour usage.
  const weekUsed = toPercent(limits.seven_day?.used_percentage);
  const weekLeft = weekUsed === null ? null : 100 - weekUsed;

  process.stdout.write(
    [
      model,
      `Context: ${context ?? '--'}`,
      `Session: ${session ?? '--'}/${weekLeft ?? '--'}`,
      `Reset: ${reset ?? '--'}`,
    ].join(' | '),
  );
});

/** Merges this session's rate limits into the shared file and returns the merged view. */
function shareRateLimits(own) {
  let shared = {};
  try {
    shared = JSON.parse(fs.readFileSync(SHARED_FILE, 'utf8'));
  } catch {
    // Missing or half-written file: start from this session's values.
  }
  const merged = {
    five_hour: freshestWindow(shared.five_hour, own?.five_hour),
    seven_day: freshestWindow(shared.seven_day, own?.seven_day),
  };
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
 * Picks the freshest of two snapshots of one rate-limit window without needing a timestamp:
 * a later `resets_at` is a newer window, and within the same window usage only grows, so the
 * higher percentage is the more recent. A window that has already reset is dropped.
 */
function freshestWindow(a, b) {
  const candidates = [a, b].filter((w) => w && resetMs(w.resets_at) > Date.now() && toPercent(w.used_percentage) !== null);
  if (candidates.length === 0) return undefined;
  return candidates.reduce((best, w) => {
    const bestReset = resetMs(best.resets_at);
    const reset = resetMs(w.resets_at);
    // Resets within a minute of each other are the same window (the server may round).
    if (Math.abs(reset - bestReset) > 60_000) return reset > bestReset ? w : best;
    return Number(w.used_percentage) > Number(best.used_percentage) ? w : best;
  });
}

// `resets_at` is Unix epoch seconds; an ISO string is accepted too.
function resetMs(resetsAt) {
  if (resetsAt === null || resetsAt === undefined) return NaN;
  return typeof resetsAt === 'number' ? resetsAt * 1000 : Date.parse(resetsAt);
}

// Minutes left until the 5-hour window resets, rounded up so it shows 1p rather than 0p
// in its final minute.
function minutesUntil(resetsAt) {
  const ms = resetMs(resetsAt);
  if (!Number.isFinite(ms)) return null;
  return Math.max(0, Math.ceil((ms - Date.now()) / 60000));
}

function toPercent(value) {
  const n = Number(value);
  if (value === null || value === undefined || !Number.isFinite(n)) return null;
  return Math.round(Math.min(Math.max(n, 0), 100));
}

function contextPercent(cw) {
  if (!cw) return null;

  const reported = toPercent(cw.used_percentage);
  if (reported !== null) return reported;

  // Fallback: compute from the tokens of the latest request against the max context size.
  const size = Number(cw.context_window_size);
  const usage = cw.current_usage;
  if (!size || !usage) return null;
  const used =
    (usage.input_tokens || 0) +
    (usage.output_tokens || 0) +
    (usage.cache_creation_input_tokens || 0) +
    (usage.cache_read_input_tokens || 0);
  return toPercent((used / size) * 100);
}
