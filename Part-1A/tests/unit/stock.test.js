'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createInventory } = require('../../src/inventory');

test('stock bounds and rejected operations leave persisted bytes unchanged', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'inventory-stock-'));
  const file = path.join(dir, 'inventory.json');
  try {
    const inventory = createInventory(file);
    await inventory.register({ id: 'A', name: 'Tea', quantity: 5, reorderThreshold: 0 });
    assert.equal((await inventory.increase('A', 3)).quantity, 8);
    assert.equal((await inventory.decrease('A', 8)).quantity, 0);
    assert.equal((await inventory.increase('A', 1000000)).quantity, 1000000);
    const bytes = await fs.readFile(file);
    await assert.rejects(inventory.increase('A', 1), { code: 'INVALID_INPUT' });
    await assert.rejects(inventory.decrease('A', 1000001), { code: 'INVALID_INPUT' });
    await assert.rejects(inventory.decrease('A', 0), { code: 'INVALID_INPUT' });
    await assert.rejects(inventory.decrease('A', 1.5), { code: 'INVALID_INPUT' });
    assert.deepEqual(await fs.readFile(file), bytes);
    await inventory.decrease('A', 1000000);
    const zero = await fs.readFile(file);
    await assert.rejects(inventory.decrease('A', 1), { code: 'INSUFFICIENT_STOCK' });
    assert.deepEqual(await fs.readFile(file), zero);
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});
