import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeStreaks } from '../models/Badge.js';

//Each number is how many days ago the student was active
test('UT-07: Active days 0, 1, 2, 5 and 6 gives a current steak of 3 and the longest streak of 3.', () => {
    const result = computeStreaks([0, 1, 2, 5, 6]);

    assert.equal(result.currentStreak, 3);
    assert.equal(result.longestDaySteak, 3);

});

test('UT-08: Active days 2 and 3 give a current streak of 0 because there is no activity today or yesterday.', () => {
    const result = computeStreaks([2, 3]);

    assert.equal(result.currentStreak, 0);
    assert.equal(result.longestDaySteak, 2);

});