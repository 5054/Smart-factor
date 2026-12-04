import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createDb } from './lib/db.js';
import { buildServices, mountProtectedRoutes, mountPublicRoutes } from './routes/index.js';
import { scheduleDaily } from './jobs/scheduler.js';

const config = loadConfig();
const db = config.databaseUrl ? createDb({ connectionString: config.databaseUrl }) : null;
const services = buildServices({ db, config });

// Feature routes are registered in routes/index.js.
const app = createApp({
  config,
  db,
  mountPublic: (router) => mountPublicRoutes(router, { services, config }),
  mount: (router) => mountProtectedRoutes(router, { services }),
});

app.listen(config.port, () => {
  console.log(`Smart-Factor API on http://localhost:${config.port}/api/v1 (database ${db ? 'configured' : 'not configured'})`);
  if (config.devCodes) console.log('AUTH_DEV_CODES is on: sign-up codes are included in API responses (development only)');
});

// Scheduled jobs. Set JOBS_ENABLED=false to run them only by hand (npm run job:credit-notes).
if (services && config.jobs.enabled) {
  scheduleDaily({ name: 'credit-notes', at: config.jobs.creditNotesAt, run: () => services.jobs.creditNotes.run() });
  scheduleDaily({ name: 'vat-reminder', at: config.jobs.vatReminderAt, run: () => services.jobs.vatReminder.run() });
}
