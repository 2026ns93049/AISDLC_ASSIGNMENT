'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createPersistence, StorageError } = require('../../src/persistence');

const product = { id: 'A', name: 'Tea', quantity: 1, reorderThreshold: 1 };
const valid = JSON.stringify({ products: [product] });

async function fixture(run) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'inventory-unit-'));
  try { await run(path.join(dir, 'inventory.json'), dir); }
  finally { await fs.rm(dir, { recursive: true, force: true }); }
}

test('first use, existing inventory, schema validation and known missing', async () => {
  await fixture(async (file) => {
    const store = createPersistence(file);
    assert.deepEqual(await store.read(), { products: [] });
    await fs.writeFile(file, valid);
    assert.deepEqual(await store.read(), { products: [product] });
    await fs.unlink(file);
    await assert.rejects(store.read(), StorageError);
    for (const contents of ['{', '{}', '{"products":[],"extra":1}',
      '{"products":[{"id":"A"}]}',
      JSON.stringify({ products: [{ ...product, extra: true }] })]) {
      await fs.writeFile(file, contents);
      await assert.rejects(store.read(), StorageError);
      assert.equal(await fs.readFile(file, 'utf8'), contents);
    }
    const invalidUtf8 = Buffer.concat([Buffer.from('{"products":[{"id":"A","name":"'),
      Buffer.from([0xff]), Buffer.from('","quantity":0,"reorderThreshold":0}]}')]);
    await fs.writeFile(file, invalidUtf8);
    await assert.rejects(store.read(), StorageError);
    assert.deepEqual(await fs.readFile(file), invalidUtf8);
  });
});

test('pre-replacement failures preserve existing bytes or absence', async () => {
  for (const present of [false, true]) {
    await fixture(async (file) => {
      if (present) await fs.writeFile(file, valid);
      const operations = { ...fs, open: async () => { throw Object.assign(new Error('synthetic'), { code: 'EIO' }); } };
      const store = createPersistence(file, operations);
      await assert.rejects(store.write({ products: [product] }), StorageError);
      if (present) assert.equal(await fs.readFile(file, 'utf8'), valid);
      else await assert.rejects(fs.stat(file), { code: 'ENOENT' });
    });
  }
});

test('exclusive namespace, uncertain replacement, and reread validation', async () => {
  await fixture(async (file, dir) => {
    await fs.writeFile(file, valid);
    let temp;
    const operations = { ...fs,
      open: async (target, flags) => {
        temp = target;
        assert.match(path.basename(target), /^\.inventory\.json\.inventory-tmp-[0-9]+\.tmp$/);
        assert.equal(path.dirname(target), dir);
        assert.equal(flags, 'wx');
        return fs.open(target, flags);
      },
      rename: async (source, target) => {
        await fs.rename(source, target);
        throw Object.assign(new Error('simulated after replacement'), { code: 'EIO' });
      },
    };
    const store = createPersistence(file, operations);
    await store.read();
    const changed = { products: [{ ...product, quantity: 2 }] };
    await assert.rejects(store.write(changed), StorageError);
    assert.deepEqual(await store.read(), changed);
    await fs.writeFile(file, '{"products":[],"extra":true}');
    await assert.rejects(store.read(), StorageError);
    await fs.unlink(file);
    await assert.rejects(store.read(), StorageError);
    assert.ok(temp);
  });
});

test('unreadable inventory does not become empty inventory', async () => {
  await fixture(async (file) => {
    const operations = { ...fs, readFile: async () => { throw Object.assign(new Error('denied'), { code: 'EACCES' }); } };
    await assert.rejects(createPersistence(file, operations).read(), StorageError);
  });
});
