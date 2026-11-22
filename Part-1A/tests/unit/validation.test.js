'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { isId, isName, isCount, isAmount, isProduct, isAdjustment, isInventory } = require('../../src/validation');

test('identifier and scalar name constraints', () => {
  for (const id of ['A', 'a', 'Z-0_', 'x'.repeat(64)]) assert.equal(isId(id), true);
  for (const id of ['', 'x'.repeat(65), 'a.b', 'é', 1, null]) assert.equal(isId(id), false);
  for (const name of [' x ', '\u200b', '😀'.repeat(200)]) assert.equal(isName(name), true);
  for (const name of ['', '\u00a0\u2003\t', 'x'.repeat(201), '\ud800', '\udfff', null]) {
    assert.equal(isName(name), false);
  }
});

test('numeric and object boundaries', () => {
  for (const count of [0, 1, 1000000]) assert.equal(isCount(count), true);
  for (const count of [-1, 1.5, 1000001, NaN, '0', null]) assert.equal(isCount(count), false);
  for (const amount of [1, 1000000]) assert.equal(isAmount(amount), true);
  for (const amount of [0, -1, 1.5, 1000001, '1']) assert.equal(isAmount(amount), false);
  const product = { id: 'A', name: 'Tea', quantity: 0, reorderThreshold: 0 };
  assert.equal(isProduct(product), true);
  assert.equal(isProduct({ ...product, extra: 1 }), false);
  const { name, ...missing } = product;
  assert.equal(isProduct(missing), false);
  assert.equal(isAdjustment({ quantity: 1 }), true);
  assert.equal(isAdjustment({ quantity: 1, extra: 1 }), false);
  assert.equal(isAdjustment(null), false);
  assert.equal(isInventory({ products: [product] }), true);
  assert.equal(isInventory({ products: [product, product] }), false);
  assert.equal(isInventory({ products: [], extra: true }), false);
  assert.equal(isInventory({}), false);
  assert.equal(isInventory({ products: [missing] }), false);
  assert.equal(isInventory({ products: [{ ...product, extra: true }] }), false);
  assert.equal(name, 'Tea');
});
