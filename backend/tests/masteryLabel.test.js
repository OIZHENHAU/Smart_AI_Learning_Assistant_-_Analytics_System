import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getOverallPercentageColour } from '../../frontend/ai-learning-assistant/src/utils/masteryLabel.js';

test('UT-09: Score 85, 60, and 30 are labelled Mastered, In Progress and Not Good respectively.', () => {
    assert.equal(getOverallPercentageColour(85).label, 'Mastered');
    assert.equal(getOverallPercentageColour(60).label, 'In Progress');
    assert.equal(getOverallPercentageColour(30).label, 'Not Good');
});

test('UT-09: The boundary scores 70, 50, and 49 get the correct label', () => {
    assert.equal(getOverallPercentageColour(70).label, 'Mastered');
    assert.equal(getOverallPercentageColour(50).label, 'In Progress');
    assert.equal(getOverallPercentageColour(49).label, 'Not Good');
});