// Applies every migration in database/migrations that has not run yet,
// each in its own transaction. An applied migration must never be edited:
// its checksum is stored, and a changed file stops the run. Add a new file instead.
import { fileURLToPath } from 'node:url';
import { connect, inTransaction, sqlFiles } from './db.js';

const dir = fileURLToPath(new URL('../migrations', import.meta.url));
const client = await connect();

try {
  await client.query(`
    create table if not exists schema_migrations (
      filename   text primary key,
      checksum   text not null,
      applied_at timestamptz not null default now()
    )`);
  const { rows } = await client.query('select filename, checksum from schema_migrations');
  const applied = new Map(rows.map((r) => [r.filename, r.checksum]));

  let ran = 0;
  for (const file of await sqlFiles(dir)) {
    if (applied.has(file.name)) {
      if (applied.get(file.name) !== file.checksum) {
        throw new Error(`${file.name} was changed after it was applied. Add a new migration instead.`);
      }
      continue;
    }
    await inTransaction(client, async () => {
      await client.query(file.sql);
      await client.query('insert into schema_migrations (filename, checksum) values ($1, $2)', [
        file.name,
        file.checksum,
      ]);
    });
    console.log(`applied ${file.name}`);
    ran += 1;
  }
  console.log(ran === 0 ? 'database is up to date' : `${ran} migration(s) applied`);
} finally {
  await client.end();
}
