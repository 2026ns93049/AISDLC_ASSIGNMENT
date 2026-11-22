'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const test = require('node:test');
const { createApp } = require('../../src/app');
const { start, stop, request } = require('../process-support');

const root = path.resolve(__dirname, '..', '..');
const product = { id: 'A', name: 'Tea', quantity: 5, reorderThreshold: 0 };
const synthetic = () => Object.assign(new Error('simulated filesystem fault'), { code: 'EIO' });

async function target(run) {
  assert.equal(process.platform, 'win32');
  assert.equal(path.parse(root).root.toLowerCase(), 'd:\\');
  const dir = await fs.mkdtemp(path.join(root, '.fs-verification-'));
  try { await run(path.join(dir, 'inventory.json')); }
  finally { await fs.rm(dir, { recursive: true, force: true }); }
}

async function targetApp(file, operations, run) {
  const server = createApp({ inventoryPath: file, operations }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await run(base); }
  finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

test('Windows target: absent and existing replacements survive normal process restart', async () => {
  await target(async (file) => {
    let service;
    try {
      service = await start(file);
      assert.deepEqual(await request(service.base, 'GET', '/products'), { status: 200, body: [] });
      assert.equal((await request(service.base, 'POST', '/products', product)).status, 201);
      assert.deepEqual(JSON.parse(await fs.readFile(file, 'utf8')), { products: [product] });
      assert.equal((await request(service.base, 'POST', '/products/A/increase', { quantity: 2 })).status, 200);
      assert.deepEqual(JSON.parse(await fs.readFile(file, 'utf8')),
        { products: [{ ...product, quantity: 7 }] });
      await stop(service);
      service = await start(file);
      assert.deepEqual(await request(service.base, 'GET', '/products/A'),
        { status: 200, body: { ...product, quantity: 7 } });
    } finally { if (service && service.child.connected) await stop(service); }
  });
});

test('Windows target: pre-replacement failures preserve existing bytes and absence', async () => {
  for (const present of [false, true]) {
    for (const stage of ['create', 'write']) {
      await target(async (file) => {
        const before = Buffer.from(JSON.stringify({ products: [product] }));
        if (present) await fs.writeFile(file, before);
        const operations = { ...fs, open: async (...args) => {
          if (stage === 'create') throw synthetic();
          const handle = await fs.open(...args);
          handle.writeFile = async () => { throw synthetic(); };
          return handle;
        } };
        await targetApp(file, operations, async (base) => {
          const result = await request(base, 'POST', '/products', { ...product, id: 'B' });
          assert.equal(result.status, 500);
          assert.equal(result.body.error.code, 'STORAGE_ERROR');
          if (present) assert.deepEqual(await fs.readFile(file), before);
          else await assert.rejects(fs.stat(file), { code: 'ENOENT' });
        });
      });
    }
  }
});

test('Windows target: uncertain outcomes are errors followed by validated rereads', async () => {
  await target(async (file) => {
    await fs.writeFile(file, JSON.stringify({ products: [product] }));
    let mode = 'before';
    const operations = { ...fs, rename: async (...args) => {
      if (mode === 'before') throw synthetic();
      await fs.rename(...args);
      if (mode === 'after') throw synthetic();
    } };
    await targetApp(file, operations, async (base) => {
      let result = await request(base, 'POST', '/products/A/increase', { quantity: 1 });
      assert.equal(result.status, 500);
      assert.equal(result.body.error.code, 'STORAGE_ERROR');
      assert.equal((await request(base, 'GET', '/products/A')).body.quantity, 5);
      mode = 'after';
      result = await request(base, 'POST', '/products/A/increase', { quantity: 1 });
      assert.equal(result.status, 500);
      assert.equal(result.body.error.code, 'STORAGE_ERROR');
      assert.equal((await request(base, 'GET', '/products/A')).body.quantity, 6);
      await fs.writeFile(file, '{"products":[],"unknown":true}');
      assert.equal((await request(base, 'GET', '/products')).body.error.code, 'STORAGE_ERROR');
      await fs.writeFile(file, '{"products":[]}');
      assert.deepEqual(await request(base, 'GET', '/products'), { status: 200, body: [] });
      await fs.unlink(file);
      assert.equal((await request(base, 'GET', '/products')).body.error.code, 'STORAGE_ERROR');
    });
  });
});

test('Windows target: coordinated mutations do not lose acknowledged changes', async () => {
  await target(async (file) => {
    let pause = false;
    let reached;
    let resume;
    const entered = new Promise((resolve) => { reached = resolve; });
    const released = new Promise((resolve) => { resume = resolve; });
    const operations = { ...fs, rename: async (...args) => {
      if (pause) { reached(); await released; }
      return fs.rename(...args);
    } };
    await targetApp(file, operations, async (base) => {
      assert.equal((await request(base, 'POST', '/products', product)).status, 201);
      const increases = await Promise.all([2, 3].map((quantity) =>
        request(base, 'POST', '/products/A/increase', { quantity })));
      assert.ok(increases.every((result) => result.status === 200));
      const quantities = increases.map((result) => result.body.quantity).sort((a, b) => a - b);
      assert.ok([7, 8].includes(quantities[0]));
      assert.equal(quantities[1], 10);
      assert.equal((await request(base, 'GET', '/products/A')).body.quantity, 10);
      const competing = await Promise.all([9, 9].map((quantity) =>
        request(base, 'POST', '/products/A/decrease', { quantity })));
      assert.deepEqual(competing.map((result) => result.status).sort(), [200, 409]);
      assert.equal(competing.find((result) => result.status === 409).body.error.code, 'INSUFFICIENT_STOCK');
      assert.equal((await request(base, 'GET', '/products/A')).body.quantity, 1);
      assert.equal(JSON.parse(await fs.readFile(file, 'utf8')).products[0].quantity, 1);
      pause = true;
      const mutation = request(base, 'POST', '/products/A/increase', { quantity: 1 });
      await entered;
      const read = request(base, 'GET', '/products/A');
      resume();
      assert.equal((await mutation).body.quantity, 2);
      const observed = await read;
      assert.ok([1, 2].includes(observed.body.quantity));
      assert.deepEqual(observed.body, { ...product, quantity: observed.body.quantity });
      assert.equal((await request(base, 'GET', '/products/A')).body.quantity, 2);
    });
  });
});
