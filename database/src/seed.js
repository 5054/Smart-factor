// Loads the demo data in database/seeds. Synthetic data only.
// Every seed file is written to be safe to run again (on conflict do nothing).
import { fileURLToPath } from 'node:url';
import { connect, inTransaction, sqlFiles } from './db.js';

const dir = fileURLToPath(new URL('../seeds', import.meta.url));
const client = await connect();

try {
  for (const file of await sqlFiles(dir)) {
    await inTransaction(client, () => client.query(file.sql));
    console.log(`seeded ${file.name}`);
  }
} finally {
  await client.end();
}
