'use strict';

function isId(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value);
}

function isName(value) {
  if (typeof value !== 'string') return false;
  const scalars = Array.from(value);
  return scalars.length >= 1 && scalars.length <= 200 &&
    scalars.every((character) => character.length !== 1 ||
      character.charCodeAt(0) < 0xd800 || character.charCodeAt(0) > 0xdfff) &&
    /\P{White_Space}/u.test(value);
}

function isCount(value) {
  return Number.isInteger(value) && value >= 0 && value <= 1000000;
}

function isAmount(value) {
  return isCount(value) && value >= 1;
}

function exactFields(value, fields) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === fields.length &&
    fields.every((field) => Object.prototype.hasOwnProperty.call(value, field));
}

function isProduct(value) {
  return exactFields(value, ['id', 'name', 'quantity', 'reorderThreshold']) &&
    isId(value.id) && isName(value.name) && isCount(value.quantity) && isCount(value.reorderThreshold);
}

function isAdjustment(value) {
  return exactFields(value, ['quantity']) && isAmount(value.quantity);
}

function isInventory(value) {
  if (!exactFields(value, ['products']) || !Array.isArray(value.products)) return false;
  const ids = new Set();
  for (const product of value.products) {
    if (!isProduct(product) || ids.has(product.id)) return false;
    ids.add(product.id);
  }
  return true;
}

module.exports = { isId, isName, isCount, isAmount, isProduct, isAdjustment, isInventory };
