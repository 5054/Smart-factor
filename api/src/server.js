import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createDb } from './lib/db.js';

const config = loadConfig();
const db = config.databaseUrl ? createDb({ connectionString: config.databaseUrl }) : null;

// Feature routes are added here as each backend/<task> branch lands.
const app = createApp({ config, db });

app.listen(config.port, () => {
  console.log(`Smart-Factor API on http://localhost:${config.port}/api/v1 (database ${db ? 'configured' : 'not configured'})`);
});
