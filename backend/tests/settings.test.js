import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateSettings } from '../controller/SettingController.js';
import { BADGE_TRACK_INFO } from '../models/Badge.js';

const metric = BADGE_TRACK_INFO[0].key;

test('UT-10: A badge with target value of 0 is rejected', () => {
    const data = {
        dailyGoals: [],
        badges: [{
            id: 1,
            title: 'Quiz Master',
            description: 'Complete Quizzes',
            metric,
            targetValue: 0
        }]
    };

    const error = validateSettings(data, 0);

    assert.equal(error, 'The target number of "Quiz Master" must be a whole number of 1 or more.');

});

test('UT-10: A badge with target value 5 is accepted', () => {
    const data = {
        dailyGoals: [],
        badges: [{
            id: 1,
            title: 'Quiz Master',
            description: 'Complete Quizzes',
            metric,
            targetValue: 5
        }]
    };
    assert.equal(validateSettings(data, 0), null);
    
});