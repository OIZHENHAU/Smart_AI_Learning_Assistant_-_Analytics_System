import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, calculateFillInBlankScore } from '../controller/FillInBlankController.js';

test('UT-03: Answer comparison ignores letter case and extra spaces', () => {
    const studentAnswer = ' Neural  Network';
    const correctAnswer = 'neural network';

    assert.equal(normalize(studentAnswer), normalize(correctAnswer));
});

test('UT-04: 2 correct out of 3 blanks will gives a score of 67%', () => {
    const result = calculateFillInBlankScore(2, 3);

    assert.equal(result, 67);
});

test('UT-04: A set with no blanks gives a score of 0% instead of error.', () => {
    const result = calculateFillInBlankScore(0, 0);

    assert.equal(result, 0);
});