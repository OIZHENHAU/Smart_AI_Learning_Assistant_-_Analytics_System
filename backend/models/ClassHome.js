import db from '../config/MySQL.js';
import ClassLevel from './ClassLevel.js';
import ClassComment from './ClassComment.js';
import ClassUser from './ClassUser.js';

const ACTIVITY_LIMIT = 10;

//What the class Home page shows: the viewer's own card, what is waiting for them, and the latest activity.
const ClassHome = {
    async getViewer(userId) {
        const [rows] = await db.execute(`SELECT id, username, email, role, profile_image FROM users WHERE id = ?`, [userId]);
        return rows[0];
    },

    //Staff: how much is waiting for them, and the drafts they haven't published yet.
    async getStaffHome(classId, viewerId) {
        const [[counts]] = await db.execute(
            `SELECT
                (SELECT COUNT(*) FROM problem_set_attempts a JOIN problem_sets p ON p.id = a.problem_set_id
                 WHERE p.class_id = ? AND a.status = 'submitted') AS submissions,
                (SELECT COUNT(*) FROM class_members m JOIN classes c ON c.id = m.class_id
                 WHERE m.class_id = ? AND m.status = 'pending' AND m.user_id <> c.owner_id) AS requests`,
            [classId, classId]
        );

        //A conversation is waiting when its newest message was written by a student.
        const threads = [
            ...await ClassComment.questionThreads(classId, viewerId, true),
            ...await ClassComment.videoThreads(classId, viewerId, true),
            ...await ClassComment.documentThreads(classId, viewerId, true)
        ];
        const comments = threads.filter((thread) => thread.messages.at(-1)?.author_role === 'student').length;

        const [pending] = await db.execute(
            `SELECT 'problem_set' AS type, id, title, created_at AS starts_at, NULL AS ends_at
             FROM problem_sets WHERE class_id = ? AND status = 'draft'
             UNION ALL
             SELECT 'video' AS type, id, title, created_at AS starts_at, NULL AS ends_at
             FROM class_videos WHERE class_id = ? AND status = 'draft'
             ORDER BY starts_at DESC`,
            [classId, classId]
        );

        return { stats: { submissions: counts.submissions, requests: counts.requests, comments }, pending };
    },

    //Student: their level progress, and the problem sets they saved but haven't submitted.
    //Returns null when the viewer isn't an approved student of the class.
    async getStudentHome(classId, viewerId) {
        const profile = await ClassUser.getProfile(classId, viewerId);
        if (!profile) return null;

        const levels = await ClassLevel.getLevels(classId);
        const next = levels.find((level) => profile.experience < level.xpRequired);
        const reached = levels.filter((level) => profile.experience >= level.xpRequired);
        const floor = reached.length ? reached.at(-1).xpRequired : 0;

        const progress = {
            experience: profile.experience,
            level: profile.level,
            achievements: profile.achievements.length,
            xpToNext: next ? next.xpRequired - profile.experience : null, //null = already at the highest level
            percent: next ? Math.round(((profile.experience - floor) / (next.xpRequired - floor)) * 100) : 100
        };

        const [pending] = await db.execute(
            `SELECT 'problem_set' AS type, p.id, p.title, COALESCE(p.published_at, p.created_at) AS starts_at, a.expiry_date AS ends_at
             FROM problem_set_attempt_drafts d
             JOIN problem_sets p ON p.id = d.problem_set_id
             LEFT JOIN problem_set_achievements a ON a.problem_set_id = p.id
             WHERE p.class_id = ? AND d.user_id = ? AND p.status = 'published'
               AND NOT EXISTS (SELECT 1 FROM problem_set_attempts t WHERE t.problem_set_id = p.id AND t.user_id = d.user_id)
             ORDER BY d.saved_at DESC`,
            [classId, viewerId]
        );

        return { progress, pending };
    },

    //Newest first, for the whole class: videos watched and problem sets submitted.
    async getActivities(classId) {
        const [rows] = await db.execute(
            `SELECT * FROM (
                SELECT 'watched' AS action, 'video' AS type, v.id AS item_id, v.title, NULL AS attempt_id,
                       u.id AS user_id, u.username, u.profile_image, w.last_watched_at AS happened_at
                FROM class_video_views w
                JOIN class_videos v ON v.id = w.video_id
                JOIN users u ON u.id = w.user_id
                WHERE v.class_id = ? AND v.status = 'published'
                UNION ALL
                SELECT 'attempted' AS action, 'problem_set' AS type, p.id AS item_id, p.title, a.id AS attempt_id,
                       u.id AS user_id, u.username, u.profile_image, a.submitted_at AS happened_at
                FROM problem_set_attempts a
                JOIN problem_sets p ON p.id = a.problem_set_id
                JOIN users u ON u.id = a.user_id
                WHERE p.class_id = ?
             ) activity
             ORDER BY happened_at DESC LIMIT ${ACTIVITY_LIMIT}`, [classId, classId]
        );
        return rows;
    }
};

export default ClassHome;
