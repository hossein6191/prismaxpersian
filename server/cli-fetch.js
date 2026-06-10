// One-off manual sync from the terminal:  npm run fetch
import './env.js';
import { runDailySync } from './jobs.js';

runDailySync({ force: true })
  .then((r) => { console.log(r); process.exit(0); })
  .catch((e) => { console.error(e); process.exit(1); });
