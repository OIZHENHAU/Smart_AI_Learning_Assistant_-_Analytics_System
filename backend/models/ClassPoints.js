import db from '../config/MySQL.js';
import ClassLevel from './ClassLevel.js';

//A student's points in a class = the sum of their GRADED problem set scores in that class. class_members.total_points
//keeps that sum ready for the leaderboard, and is always recalculated from the submissions (never added to), so a
//regrade or a deleted problem set can't leave it wrong. Pass a connection to run it inside an open transaction.
const RECALC_SQL = `
    UPDATE class_members m
    SET m.total_points = (
        SELECT COALESCE(SUM(a.score), 0)
        FROM problem_set_attempts a
        JOIN problem_sets p ON p.id = a.problem_set_id
        WHERE p.class_id = m.class_id AND a.user_id = m.user_id AND a.status = 'graded'
    )
    WHERE m.class_id = ?`;

//Ranks follow the sorted order with no shared ranks: 1, 2, 3, 4 (ties are ordered by the sort's tie-breakers).
const withRanks = (rows) => rows.map((row, index) => ({ ...row, rank: index + 1 }));

const ClassPoints = {
    async recalcForStudent(classId, userId, connection = db) {
        await connection.execute(`${RECALC_SQL} AND m.user_id = ?`, [classId, userId]);
    },

    async recalcForClass(classId, connection = db) {
        await connection.execute(RECALC_SQL, [classId]);
    },

    async getForStudent(classId, userId) {
        const [rows] = await db.execute(
            `SELECT total_points FROM class_members WHERE class_id = ? AND user_id = ?`, [classId, userId]
        );
        return Number(rows[0]?.total_points ?? 0);
    },

    //Both class leaderboards. Every approved student in the class, with:
    //  experience = class points (sum of graded problem set scores)
    //  level      = highest class level whose experience point they've reached (0 = none yet / no levels set)
    //  badges     = problem set achievements they earned + achievements of the levels they've reached
    async getLeaderboard(classId) {
        const [students] = await db.execute(
            `SELECT u.id AS user_id, u.username, m.total_points
             FROM class_members m JOIN users u ON u.id = m.user_id
             WHERE m.class_id = ? AND m.status = 'approved' AND u.role = 'student'`,
            [classId]
        );

        const levels = await ClassLevel.getLevels(classId); //in order, each above the one before

        const [setBadges] = await db.execute(
            `SELECT ua.user_id, ua.problem_set_id, a.title, a.badge_image
             FROM problem_set_user_achievements ua
             JOIN problem_sets p ON p.id = ua.problem_set_id
             JOIN problem_set_achievements a ON a.problem_set_id = ua.problem_set_id
             WHERE p.class_id = ?
             ORDER BY ua.earned_at ASC`,
            [classId]
        );

        const players = students.map((s) => {
            const experience = Number(s.total_points);
            const reached = levels.filter((l) => experience >= l.xpRequired);

            const badges = [
                ...reached.filter((l) => l.achievement).map((l) => ({
                    key: `level-${l.id}`,
                    title: `${l.achievement.title} (Level ${l.levelNumber})`,
                    image: l.achievement.badgeImage ? `/uploads/class-level-badges/${l.achievement.badgeImage}` : null
                })),
                ...setBadges.filter((b) => b.user_id === s.user_id).map((b) => ({
                    key: `set-${b.problem_set_id}`,
                    title: b.title,
                    image: b.badge_image ? `/uploads/problem-set-badges/${b.badge_image}` : null
                }))
            ];

            return { user_id: s.user_id, username: s.username, experience, level: reached.length, badges };
        });

        const byName = (a, b) => a.username.localeCompare(b.username);

        //Equal experience: A-Z by name. Equal badge count: more experience first, then A-Z.
        const byLevel = withRanks([...players].sort((a, b) => b.experience - a.experience || byName(a, b)));
        const byAchievements = withRanks(
            [...players].sort((a, b) => b.badges.length - a.badges.length || b.experience - a.experience || byName(a, b))
        );

        return { byLevel, byAchievements };
    }
};

export default ClassPoints;
