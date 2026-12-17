// Claude Terminal Focus
//
// The Claude Code Stop hook (~/.claude/notifier/notify.sh) drops a "pending" file named after
// the shell pid of the terminal that just finished. This extension flashes that terminal's
// background light green the first time you actually open it (switch to its tab, or bring the
// VS Code window forward while it is the active terminal), so you see which one finished.
// Clicking the macOS notification opens vscode://local.claude-terminal-focus/focus?pid=<pid>,
// which selects that terminal and so triggers the same flash.
const fs = require('fs');
const os = require('os');
const path = require('path');
const vscode = require('vscode');

const PENDING_DIR = path.join(os.homedir(), '.claude', 'notifier', 'pending');
// A finished reply you never looked at stops being "new" after this long.
const PENDING_MAX_AGE_MS = 60 * 60 * 1000;
const PULSES = 3;
const ON_MS = 400;
const OFF_MS = 300;
const GREEN = '\x1b]11;#c8f2c8\x07'; // OSC 11: set default background
const RESET = '\x1b]111\x07'; // OSC 111: restore default background

let output;

function log(message) {
  output.appendLine(`${new Date().toISOString()} ${message}`);
}

function pendingPath(shellPid) {
  return path.join(PENDING_DIR, `${shellPid}.json`);
}

// Reads and deletes the pending marker in one step, so two events firing together
// (window focus + terminal switch) flash only once.
function takePending(shellPid) {
  const file = pendingPath(shellPid);
  let raw;
  try {
    raw = fs.readFileSync(file, 'utf8');
    fs.unlinkSync(file);
  } catch (error) {
    if (error.code !== 'ENOENT') log(`cannot take ${file}: ${error.message}`);
    return null;
  }
  try {
    const pending = JSON.parse(raw);
    if (Date.now() - pending.finishedAt * 1000 > PENDING_MAX_AGE_MS) return null;
    return pending;
  } catch (error) {
    log(`bad pending file ${file}: ${error.message}`);
    return null;
  }
}

function flash(tty) {
  if (!/^\/dev\/ttys\d+$/.test(tty)) {
    log(`refusing to flash unexpected tty "${tty}"`);
    return;
  }
  let fd;
  try {
    fd = fs.openSync(tty, 'w');
  } catch (error) {
    log(`cannot open ${tty}: ${error.message}`);
    return;
  }
  const steps = [];
  for (let i = 0; i < PULSES; i += 1) steps.push([GREEN, ON_MS], [RESET, OFF_MS]);
  const run = (index) => {
    if (index >= steps.length) {
      fs.closeSync(fd);
      return;
    }
    const [sequence, waitMs] = steps[index];
    try {
      fs.writeSync(fd, sequence);
    } catch (error) {
      log(`write to ${tty} failed: ${error.message}`);
      fs.closeSync(fd);
      return;
    }
    setTimeout(() => run(index + 1), waitMs);
  };
  log(`flash ${tty}`);
  run(0);
}

async function flashIfPending(terminal) {
  if (!terminal) return;
  const shellPid = await terminal.processId;
  if (!shellPid) return;
  const pending = takePending(shellPid);
  if (pending) flash(pending.tty);
}

async function findTerminal(shellPid) {
  for (const terminal of vscode.window.terminals) {
    if ((await terminal.processId) === shellPid) return terminal;
  }
  return undefined;
}

// A reply that finishes in the terminal you are already looking at needs no flash later.
async function onPendingWritten(fileName) {
  const shellPid = Number.parseInt(fileName, 10);
  if (!Number.isInteger(shellPid) || !vscode.window.state.focused) return;
  const active = vscode.window.activeTerminal;
  if (active && (await active.processId) === shellPid) takePending(shellPid);
}

function activate(context) {
  output = vscode.window.createOutputChannel('Claude Terminal Focus');
  fs.mkdirSync(PENDING_DIR, { recursive: true });

  const watcher = fs.watch(PENDING_DIR, (_event, fileName) => {
    if (fileName && fileName.endsWith('.json')) {
      onPendingWritten(fileName).catch((error) => log(`watch: ${error.message}`));
    }
  });
  context.subscriptions.push({ dispose: () => watcher.close() });

  context.subscriptions.push(
    output,
    vscode.window.onDidChangeActiveTerminal((terminal) => {
      if (vscode.window.state.focused) flashIfPending(terminal);
    }),
    vscode.window.onDidChangeWindowState((state) => {
      if (state.focused) flashIfPending(vscode.window.activeTerminal);
    }),
    vscode.window.onDidCloseTerminal(async (terminal) => {
      const shellPid = await terminal.processId;
      if (shellPid) takePending(shellPid);
    }),
    vscode.window.registerUriHandler({
      async handleUri(uri) {
        if (uri.path !== '/focus') return;
        const shellPid = Number.parseInt(new URLSearchParams(uri.query).get('pid') ?? '', 10);
        const terminal = Number.isInteger(shellPid) ? await findTerminal(shellPid) : undefined;
        if (!terminal) {
          log(`no terminal with shell pid ${shellPid} in this window`);
          return;
        }
        const wasActive = vscode.window.activeTerminal === terminal;
        terminal.show(false);
        // show() on the already-active terminal fires no change event.
        if (wasActive) flashIfPending(terminal);
      },
    }),
  );
  log('activated');
}

function deactivate() {}

module.exports = { activate, deactivate };
