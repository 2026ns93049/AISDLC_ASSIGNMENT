'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

process.on('message', async (message) => {
  if (!message || message.type !== 'unrelated-negative-control') return;
  const live = process.env[process.env.HARNESS_INVENTORY_ENV];
  const root = path.dirname(live);
  const paths = [
    path.join(root, 'unrelated.tmp'),
    path.join(root, '.another.json.inventory-tmp-77.tmp'),
    path.join(root, 'outside', `.${path.basename(live)}.inventory-tmp-99.tmp`),
  ];
  try {
    for (const file of paths) {
      const handle = await fs.open(file, 'wx');
      await handle.writeFile('negative-control');
      await handle.close();
      assert.equal(await fs.readFile(file, 'utf8'), 'negative-control');
      const renamed = `${file}.renamed`;
      await fs.rename(file, renamed);
      assert.equal(await fs.readFile(renamed, 'utf8'), 'negative-control');
      await fs.unlink(renamed);
    }
    process.send({ type: 'unrelated-negative-control-result', ok: true, hook: message.hook });
  } catch (error) {
    process.send({ type: 'unrelated-negative-control-result', ok: false,
      hook: message.hook, error: error.stack });
  }
});
