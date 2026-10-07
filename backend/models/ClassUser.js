import db from '../config/MySQL.js';
import ClassLevel from './ClassLevel.js';

const PAGE_SIZE = 18; //six rows of three

//The students of a class, for the Users page and a student's profile.
const ClassUser = {
    //One page of the approved students, A-Z: { items, total, page, totalPages }.
    //name matches the username; the dates filter on when they joined the class.
    async getStudents(classId, { name, startDate, endDate, page } = {}) {
        let where = `FROM class_members m JOIN users u ON u.id = m.user_id
                     WHERE m.class_id = ? AND m.status = 'approved' AND u.role = 'student'`;
        const params = [classId];

        if (name && name.trim()) { where += ` AND u.username LIKE ?`; params.push(`%${name.trim()}%`); }
        if (startDate) { where += ` AND DATE(m.joined_at) >= ?`; params.push(startDate); }
        if (endDate) { where += ` AND DATE(m.joined_at) <= ?`; params.push(endDate); }

        const [[{ total }]] = await db.execute(`SELECT COUNT(*) AS total ${where}`, params);
        const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
        const current = Math.min(Math.max(1, Number.parseInt(page, 10) || 1), totalPages);

        //LIMIT/OFFSET are whole numbers worked out above, so they're safe to write into the query.
        const [items] = await db.execute(
            `SELECT u.id, u.username, u.profile_image, m.joined_at ${where}
             ORDER BY u.username ASC, u.id ASC LIMIT ${PAGE_SIZE} OFFSET ${(current - 1) * PAGE_SIZE}`, params
        );

        return { items, total, page: current, totalPages };
    },

    //One student's profile in this class, or null when they aren't an approved student of it.
    //achievements = the level achievements they've reached, then the problem set achievements they earned
    //(the same badges the class leaderboard counts).
    async getProfile(classId, userId) {
        const [rows] = await db.execute(
            `SELECT u.id, u.username, u.email, u.role, u.profile_image, m.joined_at, m.total_points
             FROM class_members m JOIN users u ON u.id = m.user_id
             WHERE m.class_id = ? AND m.user_id = ? AND m.status = 'approved' AND u.role = 'student'`,
            [classId, userId]
        );
        const student = rows[0];
        if (!student) return null;

        const experience = Number(student.total_points);
        const levels = await ClassLevel.getLevels(classId);
        const reached = levels.filter((level) => experience >= level.xpRequired);

        const [setBadges] = await db.execute(
            `SELECT ua.problem_set_id, a.title, a.description, a.badge_image, p.title AS assessment
             FROM problem_set_user_achievements ua
             JOIN problem_sets p ON p.id = ua.problem_set_id
             JOIN problem_set_achievements a ON a.problem_set_id = ua.problem_set_id
             WHERE p.class_id = ? AND ua.user_id = ?
             ORDER BY ua.earned_at ASC`,
            [classId, userId]
        );

        const achievements = [
            ...reached.filter((level) => level.achievement).map((level) => ({
                key: `level-${level.id}`,
                title: level.achievement.title,
                description: level.achievement.description || `Reached level ${level.levelNumber}`,
                image: level.achievement.badgeImage ? `/uploads/class-level-badges/${level.achievement.badgeImage}` : null
            })),
            ...setBadges.map((badge) => ({
                key: `set-${badge.problem_set_id}`,
                title: badge.title,
                description: badge.description || `Earned in ${badge.assessment}`,
                image: badge.badge_image ? `/uploads/problem-set-badges/${badge.badge_image}` : null
            }))
        ];

        return {
            id: student.id, username: student.username, email: student.email, role: student.role,
            profile_image: student.profile_image, joined_at: student.joined_at,
            experience, level: reached.length, achievements
        };
    }
};

export default ClassUser;
