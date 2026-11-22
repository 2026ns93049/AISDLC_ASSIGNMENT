'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const test = require('node:test');
const { withApp } = require('../support');

const product = { id: 'A', name: 'Tea', quantity: 5, reorderThreshold: 0 };
const failure = () => Object.assign(new Error('simulated filesystem failure'), { code: 'EIO' });

test('temporary creation and write failures preserve bytes and absence', async () => {
  for (const present of [false, true]) {
    for (const kind of ['create', 'write']) {
      let active = false;
      const operations = { ...fs, open: async (...args) => {
        if (active && kind === 'create') throw failure();
        const handle = await fs.open(...args);
        if (active && kind === 'write') handle.writeFile = async () => { throw failure(); };
        return handle;
      } };
      await withApp(async ({ request, file }) => {
        if (present) await request('POST', '/products', product);
        const before = present ? await fs.readFile(file) : null;
        active = true;
        const response = await request('POST', '/products', { ...product, id: 'B' });
        assert.equal(response.status, 500);
        assert.equal(response.body.error.code, 'STORAGE_ERROR');
        if (present) assert.deepEqual(await fs.readFile(file), before);
        else await assert.rejects(fs.stat(file), { code: 'ENOENT' });
        assert.deepEqual((await fs.readdir(path.dirname(file))).sort(), present ? ['inventory.json'] : []);
      }, operations);
    }
  }
});

test('uncertain replacement errors reload and validate observable state', async () => {
  let mode = '';
  const operations = { ...fs, rename: async (...args) => {
    if (mode === 'before') throw failure();
    await fs.rename(...args);
    if (mode === 'after') throw failure();
  } };
  await withApp(async ({ request, file }) => {
    await request('POST', '/products', product);
    mode = 'before';
    assert.equal((await request('POST', '/products/A/increase', { quantity: 1 })).body.error.code, 'STORAGE_ERROR');
    assert.equal((await request('GET', '/products/A')).body.quantity, 5);
    mode = 'after';
    assert.equal((await request('POST', '/products/A/increase', { quantity: 1 })).body.error.code, 'STORAGE_ERROR');
    assert.equal((await request('GET', '/products/A')).body.quantity, 6);
    const missingProductFields = Object.keys(product).map((field) => {
      const partial = { ...product };
      delete partial[field];
      return JSON.stringify({ products: [partial] });
    });
    for (const contents of ['{', '{}', '{"products":[],"extra":1}', ...missingProductFields,
      JSON.stringify({ products: [{ ...product, extra: true }] })]) {
      await fs.writeFile(file, contents);
      const response = await request('GET', '/products');
      assert.equal(response.status, 500);
      assert.equal(response.body.error.code, 'STORAGE_ERROR');
    }
    await fs.writeFile(file, '{"products":[]}');
    assert.deepEqual(await request('GET', '/products'), { status: 200, body: [] });
    await fs.unlink(file);
    assert.equal((await request('GET', '/products')).body.error.code, 'STORAGE_ERROR');
  }, operations);
});

test('unreadable inventory reports storage error after uncertainty', async () => {
  let unreadable = false;
  let failRename = false;
  const operations = { ...fs,
    readFile: async (...args) => { if (unreadable) throw failure(); return fs.readFile(...args); },
    rename: async (...args) => { if (failRename) throw failure(); return fs.rename(...args); },
  };
  await withApp(async ({ request }) => {
    await request('POST', '/products', product);
    failRename = true;
    assert.equal((await request('POST', '/products/A/increase', { quantity: 1 })).status, 500);
    unreadable = true;
    assert.equal((await request('GET', '/products')).body.error.code, 'STORAGE_ERROR');
    unreadable = false;
    assert.equal((await request('GET', '/products/A')).body.quantity, 5);
  }, operations);
});
