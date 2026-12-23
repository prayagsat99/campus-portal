// Used by the double-click starters: checks Node.js, starts the portal and opens the browser.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 13)) {
  console.log(`\nCampus Portal needs Node.js 22.13 or newer. This computer has ${process.versions.node}.\nInstall the LTS version from https://nodejs.org and try again.\n`);
  process.exit(1);
}
if (!existsSync(new URL('../node_modules/qrcode-generator', import.meta.url))) { console.log('\nOne step is missing. Run this in the portal folder, then try again:\n\n  npm install\n'); process.exit(1); }
process.removeAllListeners('warning'); // hides Node's "SQLite is experimental" notice

const show = (url) => {
  if (process.env.NO_BROWSER) return;
  const [cmd, args] = { win32: ['cmd', ['/c', 'start', '', url]], darwin: ['open', [url]] }[process.platform] || ['xdg-open', [url]];
  spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
};
const { config } = await import('../src/config.js'), url = `http://localhost:${config.port}`;
const running = await fetch(`http://127.0.0.1:${config.port}/healthz`, { signal: AbortSignal.timeout(1500) }).then((r) => r.text()).then((t) => t === 'ok', () => false);
if (running) { console.log(`Campus Portal is already running. Opening ${url}`); show(url); } else {
  const { server } = await import('../server.js');
  const ready = () => { console.log('\nKeep this window open while you use the portal. Close it to stop.\n'); if (config.seedDemo || config.publicDemo) show(url); };
  if (server.listening) ready(); else server.once('listening', ready);
}
