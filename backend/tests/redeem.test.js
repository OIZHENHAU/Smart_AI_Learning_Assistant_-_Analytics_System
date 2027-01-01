import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import db from '../config/MySQL.js';
import Achievement from '../models/Achievement.js';

//A fake database connection, take the real points are never changed it in MySQL
function createFakeConnection(points, numUnlock) {
    const data = { points, numUnlock, committed: false };

    data.connection = {
        beginTransaction: async () => {},
        commit: async () => { data.committed = true; },
        rollback: async () => {},
        release: () => {},
        execute: async (sql, params) => {
            if (sql.includes('FROM unlocked_features')) {
                return [[{ id: 1, point_needed: 8, limit_number: 5, num_unlock: data.numUnlock }]];
            }

            if (sql.includes('FROM achievements')) {
                return [[{ total_points: data.points }]];
            }

            if (sql.includes('UPDATE achievements')) {
                data.points -= params[0];
            }

            if (sql.includes('UPDATE unlocked_features')) {
                data.numUnlock += 1;
            }

            return [{ affectedRows: 1 }];
        }
    };

    mock.method(db, 'getConnection', async () => data.connection);
    return data;
}

test('UT-12: Redeeming an 8-point feature with 20 points leaves 12 points and adds 1 unlock', async () => {
    const data = createFakeConnection(20, 0);

    const result = await Achievement.redeemUnlockFeature({ userId: 1, featureId: 1 });

    assert.equal(result.success, true);
    assert.equal(result.remaining_points, 12);
    assert.equal(data.points, 12);
    assert.equal(data.numUnlock, 1);
    assert.equal(data.committed, true);
});

test('UT-13: Redeeming with only 7 points is rejected and nothing is deducted', async () => {
    const data = createFakeConnection(7, 0);

    const result = await Achievement.redeemUnlockFeature({ userId: 1, featureId: 1 });

    assert.equal(result.success, false);
    assert.equal(data.points, 7);
    assert.equal(data.numUnlock, 0);
    assert.equal(data.committed, false);
});

test('UT-14: Redeeming at the limit of 5 unlocks is rejected and nothing is deducted', async () => {
    const data = createFakeConnection(20, 5);

    const result = await Achievement.redeemUnlockFeature({ userId: 1, featureId: 1 });

    assert.equal(result.success, false);
    assert.equal(data.points, 20);
    assert.equal(data.numUnlock, 5);
    assert.equal(data.committed, false);
});
