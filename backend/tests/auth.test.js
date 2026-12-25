import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashResetToken } from '../controller/AuthController.js';

test('UT-11: The same token hashed twice gives the same 64-character hash', () => {
    const token = 'a1b2c3d4e5f6';

    const firstHash = hashResetToken(token);
    const secondHash = hashResetToken(token);

    assert.equal(firstHash, secondHash);
    assert.equal(firstHash.length, 64);
    assert.match(firstHash, /^[0-9a-f]{64}$/);
});

test('UT-11: A different token gives a different hash, and the hash is not the token itself', () => {
    assert.notEqual(hashResetToken('token-one'), hashResetToken('token-two'));
    assert.notEqual(hashResetToken('token-one'), 'token-one');
});