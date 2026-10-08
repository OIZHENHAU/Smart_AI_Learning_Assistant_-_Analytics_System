import Document from '../models/Document.js';
import Flashcard from '../models/Flashcard.js';
import Quiz from '../models/Quiz.js';
import db from '../config/MySQL.js';

const ACTIVITY_PAGE_SIZE = 5;

//Get user's learning statistics GET /api/dashboard/main-page
//Get user's learning statistics GET /api/progress/dashboard
export const getMainDashboard = async (req, res, next) => {
    try {
        const userId = req.user.id;

        //Get total docuemnt counts
        const [documentRows] = await db.execute(
            `
            SELECT COUNT(*) AS totalDocuments
            FROM documents
            WHERE user_id = ?
            `, [userId]
        );
        const totalDocuments = documentRows[0].totalDocuments;
        //const totalFlashcardSets = await Flashcard.countDocuments({ userId });

        //Get all quizzes
        const [totalQuizRows] = await db.execute(
            `
            SELECT COUNT(*) AS totalQuizzes
            FROM quizzes
            WHERE user_id = ?
            `, [userId]
        );

        const totalQuizzes = totalQuizRows[0].totalQuizzes;


        //Get quiz performance list
        const [recentQuizzes] = await db.execute(
            `
            SELECT id, title, score, total_questions, completed_at, last_attempt
            FROM quizzes
            WHERE user_id = ? AND completed_at IS NOT NULL
            ORDER BY completed_at DESC
            LIMIT 10
            `, [userId]
        );

        //Get all recent document list
        const [recentDocument] = await db.execute(
            `
            SELECT id, title, file_name, upload_date, last_accessed
            FROM documents
            WHERE user_id = ?
            ORDER BY upload_date DESC
            LIMIT 10
            `, [userId]
        );


        //Who is looking, with their app-wide level and experience (a user who never earned XP has no achievements row yet).
        const [[viewer]] = await db.execute(
            `SELECT u.username, u.profile_image, COALESCE(a.current_level, 0) AS current_level, COALESCE(a.total_xp, 0) AS total_xp,
                    (SELECT COUNT(*) FROM badges b WHERE b.user_id = u.id AND b.is_unlocked = TRUE) AS achievements
             FROM users u LEFT JOIN achievements a ON a.user_id = u.id
             WHERE u.id = ?`, [userId]
        );

        //level_length is the total XP a level starts at, so the next level is the first one above the user's XP.
        const [levels] = await db.execute(`SELECT level_length FROM gamification_level ORDER BY level_number ASC`);
        const experience = Number(viewer.total_xp);
        const next = levels.find((level) => experience < level.level_length);
        const floor = levels.filter((level) => experience >= level.level_length).at(-1)?.level_length ?? 0;
        const progress = {
            level: viewer.current_level,
            experience,
            achievements: viewer.achievements,
            xpToNext: next ? next.level_length - experience : null, //null = already at the highest level
            percent: next ? Math.round(((experience - floor) / (next.level_length - floor)) * 100) : 100
        };

        //The user's own activity across documents, flashcards, quizzes and fill-in-the-blank sets,
        //newest first, one page at a time (?activityPage=).
        const activitySource =
            `FROM (
                SELECT 'document_uploaded' AS action, d.id AS item_id, d.id AS document_id, d.title, d.upload_date AS happened_at
                FROM documents d WHERE d.user_id = ?
                UNION ALL
                SELECT 'flashcards_created', f.id, f.document_id, d.title, f.created_at
                FROM flashcards f JOIN documents d ON d.id = f.document_id WHERE f.user_id = ?
                UNION ALL
                SELECT 'quiz_attempted', q.id, q.document_id, q.title, q.last_attempt
                FROM quizzes q WHERE q.user_id = ? AND q.completed_at IS NULL AND q.last_attempt IS NOT NULL
                UNION ALL
                SELECT 'quiz_finished', q.id, q.document_id, q.title, q.completed_at
                FROM quizzes q WHERE q.user_id = ? AND q.completed_at IS NOT NULL
                UNION ALL
                SELECT 'fill_blank_attempted', s.id, s.document_id, s.title, MAX(ua.answered_at)
                FROM fill_blank_sets s JOIN fill_blank_user_answers ua ON ua.set_id = s.id
                WHERE s.user_id = ? AND s.completed_at IS NULL
                GROUP BY s.id, s.document_id, s.title
                UNION ALL
                SELECT 'fill_blank_finished', s.id, s.document_id, s.title, s.completed_at
                FROM fill_blank_sets s WHERE s.user_id = ? AND s.completed_at IS NOT NULL
             ) activity
             WHERE happened_at IS NOT NULL`;
        const activityParams = [userId, userId, userId, userId, userId, userId];

        const [[{ total }]] = await db.execute(`SELECT COUNT(*) AS total ${activitySource}`, activityParams);
        const activityPages = Math.max(1, Math.ceil(total / ACTIVITY_PAGE_SIZE));
        const activityPage = Math.min(Math.max(1, Number.parseInt(req.query.activityPage, 10) || 1), activityPages);

        //LIMIT/OFFSET are whole numbers worked out above, so they're safe to write into the query.
        const [activities] = await db.execute(
            `SELECT * ${activitySource}
             ORDER BY happened_at DESC, action ASC, item_id DESC
             LIMIT ${ACTIVITY_PAGE_SIZE} OFFSET ${(activityPage - 1) * ACTIVITY_PAGE_SIZE}`, activityParams
        );

        res.status(200).json({
            success: true,
            data: {
                total_document: totalDocuments,
                total_quiz: totalQuizzes,
                recent_quizzes: recentQuizzes,
                recent_document: recentDocument,
                profile: { username: viewer.username, profile_image: viewer.profile_image },
                progress,
                activities,
                activity_page: activityPage,
                activity_pages: activityPages
            }
        });

    } catch (error) {
        console.error("Fail to load the main page/dashboard at the frontend due to: " + error);
        next(error);
    }
}