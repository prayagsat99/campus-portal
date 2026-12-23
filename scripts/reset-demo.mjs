// Deletes everything in the data folder's database and uploads, then loads the demo dataset again.
import { wipe } from '../src/db.js';
import { removeAll } from '../src/storage.js';
import { seed } from '../src/seed.js';
if (!process.argv.includes('--yes')) { console.log('This deletes ALL portal data and loads the demo dataset.\nStop the server, then run: npm run demo:reset -- --yes'); process.exit(1); }
wipe(); await removeAll(); await seed();
console.log('The demo dataset is loaded.');
