'use strict';

const { createPersistence } = require('./persistence');
const { isId, isProduct, isAmount } = require('./validation');

function failure(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function ordered(products) {
  return products.slice().sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

function createInventory(inventoryPath, operations) {
  const storage = createPersistence(inventoryPath, operations);
  let tail = Promise.resolve();

  function execute(action) {
    const result = tail.then(async () => action(await storage.read(), storage));
    tail = result.then(() => undefined, () => undefined);
    return result;
  }

  function register(product) {
    if (!isProduct(product)) throw failure('INVALID_INPUT');
    return execute(async (inventory, store) => {
      if (inventory.products.some((item) => item.id === product.id)) throw failure('DUPLICATE_PRODUCT');
      const created = { ...product };
      inventory.products.push(created);
      await store.write(inventory);
      return created;
    });
  }

  function get(id) {
    if (!isId(id)) throw failure('INVALID_INPUT');
    return execute((inventory) => {
      const product = inventory.products.find((item) => item.id === id);
      if (!product) throw failure('PRODUCT_NOT_FOUND');
      return product;
    });
  }

  function list() {
    return execute((inventory) => ordered(inventory.products));
  }

  function lowStock() {
    return execute((inventory) => ordered(inventory.products.filter(
      (product) => product.quantity <= product.reorderThreshold)));
  }

  async function adjust(id, amount, direction) {
    if (!isId(id) || !isAmount(amount)) throw failure('INVALID_INPUT');
    return execute(async (inventory, store) => {
      const product = inventory.products.find((item) => item.id === id);
      if (!product) throw failure('PRODUCT_NOT_FOUND');
      const quantity = product.quantity + direction * amount;
      if (quantity < 0) throw failure('INSUFFICIENT_STOCK');
      if (quantity > 1000000) throw failure('INVALID_INPUT');
      product.quantity = quantity;
      await store.write(inventory);
      return product;
    });
  }

  return {
    register, get, list, lowStock,
    increase: (id, amount) => adjust(id, amount, 1),
    decrease: (id, amount) => adjust(id, amount, -1),
  };
}

module.exports = { createInventory, failure };
