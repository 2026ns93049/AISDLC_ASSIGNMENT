'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createApp } = require('../../src/app');

function request(port, route, body, contentType) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: route, method: 'POST',
      headers: contentType ? { 'content-type': contentType } : {} }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(Buffer.concat(chunks).toString()) }));
    });
    req.on('error', reject);
    req.end(body);
  });
}

test('media, syntax and input validation precede inaccessible storage', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'inventory-errors-'));
  const file = path.join(dir, 'inventory.json');
  await fs.writeFile(file, '{');
  const server = createApp({ inventoryPath: file }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const port = server.address().port;
    for (const [body, type, status, code] of [
      ['{', 'text/plain', 415, 'UNSUPPORTED_MEDIA_TYPE'],
      ['{', 'application/json', 400, 'INVALID_INPUT'],
      ['{}', 'application/json', 400, 'INVALID_INPUT'],
      ['{"id":"A","name":"Tea","quantity":0,"reorderThreshold":0}', 'application/json', 500, 'STORAGE_ERROR'],
    ]) {
      const response = await request(port, '/products', body, type);
      assert.equal(response.status, status);
      assert.deepEqual(Object.keys(response.body), ['error']);
      assert.deepEqual(Object.keys(response.body.error).sort(), ['code', 'message']);
      assert.equal(response.body.error.code, code);
      assert.ok(response.body.error.message.length > 0);
      assert.ok(!response.body.error.message.includes(file));
    }
    assert.equal(await fs.readFile(file, 'utf8'), '{');
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await fs.rm(dir, { recursive: true, force: true });
  }
});
