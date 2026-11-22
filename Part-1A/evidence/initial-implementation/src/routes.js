'use strict';

const express = require('express');
const { failure } = require('./inventory');
const { isId, isProduct, isAdjustment } = require('./validation');

async function jsonBody(req, res, next) {
  const contentType = req.headers['content-type'] || '';
  if (!/^\s*application\/json\s*(?:;.*)?$/i.test(contentType)) return next(failure('UNSUPPORTED_MEDIA_TYPE'));
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
    req.body = JSON.parse(text);
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError) return next(failure('INVALID_INPUT'));
    return next(error);
  }
  return next();
}

function createRouter(inventory) {
  const router = express.Router();
  router.post('/products', jsonBody, async (req, res) => {
    if (!isProduct(req.body)) throw failure('INVALID_INPUT');
    res.status(201).json(await inventory.register(req.body));
  });
  router.get('/products', async (req, res) => res.json(await inventory.list()));
  router.get('/low-stock', async (req, res) => res.json(await inventory.lowStock()));
  router.get('/products/:id', async (req, res) => {
    if (!isId(req.params.id)) throw failure('INVALID_INPUT');
    res.json(await inventory.get(req.params.id));
  });
  for (const action of ['increase', 'decrease']) {
    router.post(`/products/:id/${action}`, jsonBody, async (req, res) => {
      if (!isId(req.params.id) || !isAdjustment(req.body)) throw failure('INVALID_INPUT');
      res.json(await inventory[action](req.params.id, req.body.quantity));
    });
  }
  return router;
}

module.exports = { createRouter };
