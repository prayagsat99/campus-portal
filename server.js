import { randomBytes } from 'node:crypto';
import { config } from './src/config.js';
import { db, get, isNew, saveSettings } from './src/db.js';
import { createServer } from './src/http.js';
import { errorPage } from './src/ui.js';
import { sha } from './src/auth.js';
import { startDemo } from './src/demo.js';
import './src/routes/home.js';
import './src/routes/account.js';
import './src/routes/people.js';
import './src/routes/classes.js';
import './src/routes/notes.js';
import './src/routes/pay.js';
import './src/routes/canteen.js';
import './src/routes/complaints.js';
import './src/routes/elections.js';
import './src/routes/settings.js';
import './src/routes/modules.js';

const empty = () => !get('SELECT 1 FROM users LIMIT 1');
if (config.publicDemo) await startDemo();
else if (isNew && config.seedDemo) { const { seed } = await import('./src/seed.js'); await seed(); }

export const server = createServer({ renderError: errorPage });
server.requestTimeout = 120_000;
server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Port ${config.port} is already in use. Set PORT in .env to another number.` : e); process.exit(1); });
server.listen(config.port, config.host, () => {
  const at = `http://${config.host === '0.0.0.0' ? 'localhost' : config.host}:${server.address().port}`;
  console.log(`Campus Portal is running at ${at}`);
  if (!config.publicDemo && empty()) { const key = randomBytes(18).toString('base64url'); saveSettings({ setup_hash: sha(key) }); console.log(`Create the first administrator: ${at}/setup?key=${key}`); }
});
const stop = () => { server.close(() => { db.exec('PRAGMA optimize'); db.close(); process.exit(0); }); server.closeIdleConnections(); setTimeout(() => process.exit(0), 5000).unref(); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
