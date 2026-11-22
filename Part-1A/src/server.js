'use strict';

const path = require('node:path');
const { createApp } = require('./app');

const port = process.env.PORT === undefined ? 3000 : Number(process.env.PORT);
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  throw new Error('PORT must be an integer from 0 to 65535.');
}
const inventoryPath = process.env.INVENTORY_FILE || path.resolve('inventory.json');
createApp({ inventoryPath }).listen(port, '127.0.0.1', () => {
  console.log(`Inventory API listening on port ${port}.`);
});
