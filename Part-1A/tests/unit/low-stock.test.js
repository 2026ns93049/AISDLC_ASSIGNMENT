'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createInventory } = require('../../src/inventory');

test('low stock includes equality and zero, excludes higher stock and preserves ID order', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'inventory-low-'));
  try {
    const inventory = createInventory(path.join(dir, 'inventory.json'));
    assert.deepEqual(await inventory.lowStock(), []);
    const products = [
      { id: 'b', name: 'b', quantity: 3, reorderThreshold: 2 },
      { id: 'a', name: 'a', quantity: 2, reorderThreshold: 2 },
      { id: 'A', name: 'A', quantity: 0, reorderThreshold: 0 },
      { id: 'C', name: 'C', quantity: 1, reorderThreshold: 2 },
    ];
    for (const product of products) await inventory.register(product);
    assert.deepEqual(await inventory.lowStock(), [products[2], products[3], products[1]]);
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});
