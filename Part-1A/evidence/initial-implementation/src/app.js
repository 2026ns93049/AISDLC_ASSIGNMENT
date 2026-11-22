'use strict';

const express = require('express');
const { createInventory } = require('./inventory');
const { StorageError } = require('./persistence');
const { createRouter } = require('./routes');

const messages = {
  INVALID_INPUT: [400, 'Invalid input.'],
  PRODUCT_NOT_FOUND: [404, 'Product not found.'],
  DUPLICATE_PRODUCT: [409, 'Product identifier already exists.'],
  INSUFFICIENT_STOCK: [409, 'Insufficient stock.'],
  UNSUPPORTED_MEDIA_TYPE: [415, 'Unsupported media type.'],
  STORAGE_ERROR: [500, 'Inventory storage is unavailable.'],
};

function createApp({ inventoryPath, operations } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(createRouter(createInventory(inventoryPath, operations)));
  app.use((req, res) => res.status(404).json({
    error: { code: 'PRODUCT_NOT_FOUND', message: messages.PRODUCT_NOT_FOUND[1] },
  }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    let code;
    if (error instanceof StorageError) code = 'STORAGE_ERROR';
    else if (Object.prototype.hasOwnProperty.call(messages, error.code)) code = error.code;
    else if (error.type === 'entity.parse.failed' || error instanceof URIError) code = 'INVALID_INPUT';
    else {
      console.error('Unexpected server error:', error);
      code = 'STORAGE_ERROR';
    }
    const [status, message] = messages[code];
    return res.status(status).json({ error: { code, message } });
  });
  return app;
}

module.exports = { createApp };
