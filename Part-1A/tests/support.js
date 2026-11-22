'use strict';

const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../src/app');

async function withApp(run, operations) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'inventory-app-'));
  const file = path.join(directory, 'inventory.json');
  const server = createApp({ inventoryPath: file, operations }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  async function request(method, route, body) {
    const response = await fetch(base + route, {
      method,
      ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    });
    return { status: response.status, body: await response.json() };
  }
  try { await run({ file, request, base }); }
  finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await fs.rm(directory, { recursive: true, force: true });
  }
}

module.exports = { withApp };
