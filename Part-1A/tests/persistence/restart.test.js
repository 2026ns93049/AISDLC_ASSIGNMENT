'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { start, stop, request } = require('../process-support');

test('ordinary acknowledged changes survive normal process restart', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'inventory-restart-'));
  const file = path.join(dir, 'inventory.json');
  let service;
  try {
    service = await start(file);
    assert.deepEqual(await request(service.base, 'GET', '/products'), { status: 200, body: [] });
    const product = { id: 'A', name: 'Tea', quantity: 5, reorderThreshold: 1 };
    assert.equal((await request(service.base, 'POST', '/products', product)).status, 201);
    assert.equal((await request(service.base, 'POST', '/products/A/increase', { quantity: 2 })).body.quantity, 7);
    await stop(service);
    service = await start(file);
    assert.deepEqual(await request(service.base, 'GET', '/products/A'),
      { status: 200, body: { ...product, quantity: 7 } });
    await stop(service);
    service = undefined;
    await fs.unlink(file);
    service = await start(file);
    assert.deepEqual(await request(service.base, 'GET', '/products'), { status: 200, body: [] });
  } finally {
    if (service && service.child.connected) await stop(service);
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('malformed and schema-invalid existing files are not reset', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'inventory-invalid-'));
  const file = path.join(dir, 'inventory.json');
  let service;
  try {
    for (const contents of ['{', '{"products":[],"unknown":true}']) {
      await fs.writeFile(file, contents);
      service = await start(file);
      const response = await request(service.base, 'GET', '/products');
      assert.equal(response.status, 500);
      assert.equal(response.body.error.code, 'STORAGE_ERROR');
      assert.equal(await fs.readFile(file, 'utf8'), contents);
      await stop(service);
      service = undefined;
    }
  } finally {
    if (service && service.child.connected) await stop(service);
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('an unreadable inventory path is a storage error and is not reset', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'inventory-unreadable-'));
  const file = path.join(dir, 'inventory.json');
  let service;
  try {
    await fs.mkdir(file);
    service = await start(file);
    const response = await request(service.base, 'GET', '/products');
    assert.equal(response.status, 500);
    assert.equal(response.body.error.code, 'STORAGE_ERROR');
    assert.equal((await fs.stat(file)).isDirectory(), true);
  } finally {
    if (service && service.child.connected) await stop(service);
    await fs.rm(dir, { recursive: true, force: true });
  }
});
