import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateQuizScore } from '../controller/QuizesController.js';

test('UT-01: 3 correct out of 5 questions will gives 60% score and 3 earned points', () => {
    const result = calculateQuizScore(3, 5);

    assert.equal(result.score, 60);
    assert.equal(result.earnedPoints, 3);

});

test('UT-02: 0 correct out of 5 questions will gives 0% score and 0 points', () => {
    const result = calculateQuizScore(0, 5);

    assert.equal(result.score, 0);
    assert.equal(result.earnedPoints, 0);

});