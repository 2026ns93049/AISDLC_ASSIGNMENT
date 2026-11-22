'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createInventory } = require('../../src/inventory');

test('registration is case-sensitive and rejected duplicates preserve bytes', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'inventory-register-'));
  const file = path.join(dir, 'inventory.json');
  try {
    const inventory = createInventory(file);
    const a = { id: 'A', name: ' Tea ', quantity: 0, reorderThreshold: 1000000 };
    const b = { id: 'a', name: '😀'.repeat(200), quantity: 1000000, reorderThreshold: 0 };
    assert.deepEqual(await inventory.register(a), a);
    assert.deepEqual(await inventory.register(b), b);
    const bytes = await fs.readFile(file);
    await assert.rejects(inventory.register(a), { code: 'DUPLICATE_PRODUCT' });
    assert.deepEqual(await fs.readFile(file), bytes);
    assert.deepEqual(await inventory.get('a'), b);
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});
