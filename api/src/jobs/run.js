// Runs one job once and exits, e.g. for a demo or after an outage:
//   npm run job:credit-notes
import { loadConfig } from '../config.js';
import { createDb } from '../lib/db.js';
import { buildServices } from '../routes/index.js';

const name = process.argv[2];
const config = loadConfig();
if (!config.databaseUrl) {
  console.error('DATABASE_URL is not set');
  process.exit(1);
}
const db = createDb({ connectionString: config.databaseUrl });
const { jobs } = buildServices({ db, config });

const job = { 'credit-notes': jobs.creditNotes, 'vat-reminder': jobs.vatReminder }[name];
if (!job) {
  console.error(`Unknown job "${name}". Known: credit-notes, vat-reminder`);
  await db.close();
  process.exit(1);
}

try {
  console.log(JSON.stringify(await job.run(), null, 2));
} finally {
  await db.close();
}
