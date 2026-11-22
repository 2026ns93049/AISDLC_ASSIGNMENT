'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { isInventory } = require('./validation');

class StorageError extends Error {
  constructor(cause) {
    super('Inventory storage is unavailable.', { cause });
    this.name = 'StorageError';
  }
}

function createPersistence(inventoryPath, operations = fs) {
  const live = path.resolve(inventoryPath);
  let knownExisting = false;
  let sequence = 0n;

  async function read() {
    let bytes;
    try {
      bytes = await operations.readFile(live);
      knownExisting = true;
    } catch (error) {
      if (error.code === 'ENOENT' && !knownExisting) return { products: [] };
      throw new StorageError(error);
    }
    let inventory;
    try {
      inventory = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    } catch (error) {
      throw new StorageError(error);
    }
    if (!isInventory(inventory)) throw new StorageError(new Error('Invalid inventory schema'));
    return inventory;
  }

  async function write(inventory) {
    let temp;
    let handle;
    let owned = false;
    try {
      for (;;) {
        sequence += 1n;
        temp = path.join(path.dirname(live), `.${path.basename(live)}.inventory-tmp-${sequence}.tmp`);
        try {
          handle = await operations.open(temp, 'wx');
          owned = true;
          break;
        } catch (error) {
          if (error.code !== 'EEXIST') throw error;
        }
      }
      await handle.writeFile(JSON.stringify(inventory), 'utf8');
      await handle.close();
      handle = undefined;
      await operations.rename(temp, live);
      owned = false;
      knownExisting = true;
    } catch (error) {
      throw new StorageError(error);
    } finally {
      if (handle) {
        try { await handle.close(); }
        catch (error) { console.error('Inventory temporary file close failed:', error.message); }
      }
      if (owned) {
        try { await operations.unlink(temp); }
        catch (error) {
          if (error.code !== 'ENOENT') console.error('Inventory temporary file cleanup failed:', error.message);
        }
      }
    }
  }

  return { read, write };
}

module.exports = { createPersistence, StorageError };
