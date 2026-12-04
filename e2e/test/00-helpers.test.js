// The pure helpers behind the HTTP suite: no stack, no database.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cents, kwacha, nextPhone } from '../src/client.js';

test('every sign-up gets a unique, valid Zamtel number', () => {
  // The old timestamp-plus-counter scheme repeated at the 10th sign-up, so check past it.
  const phones = Array.from({ length: 25 }, () => nextPhone());
  assert.equal(new Set(phones).size, phones.length, 'no two sign-ups share a number');
  for (const phone of phones) {
    assert.match(phone, /^\+26097\d{7}$/);   // normalizePhone() accepts this shape
    assert.equal(phone.length, 13);
  }
});

test('money helpers round-trip the worked-example amounts', () => {
  assert.equal(kwacha(cents('116000.00')), '116000.00');
  assert.equal(kwacha(cents('16000.00')), '16000.00');
  assert.equal(kwacha(0n), '0.00');
});
