import { createServer } from 'node:http';
import { createApp } from './app.js';

const port = Number(process.env.PORT ?? 4001);

createServer(createApp()).listen(port, () => {
  console.log(`Mock ZRA VSDC (SIMULATION) listening on http://localhost:${port}`);
});
