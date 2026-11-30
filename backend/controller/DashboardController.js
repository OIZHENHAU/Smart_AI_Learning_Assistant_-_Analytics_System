import Document from '../models/Document.js';
import Flashcard from '../models/Flashcard.js';
import Quiz from '../models/Quiz.js';
import db from '../config/MySQL.js';

//Get user's learning statistics GET /api/progress/dashboard
export const getMainDashboard = async (req, res, next) => {
    try {
        const userId = req.user.id;

        const [[userAchievementInfo]] = await db.execute(
            `SELECT u.username, u.profile_image, 
                COALESCE(a.total_Points, 0) AS total_points,
                COALESCE(a.current_steak, 0) AS current_steak,
                    (SELECT COUNT(*) FROM badges b 
                        WHERE b.user_id = u.id AND b.is_unlocked = TRUE
                    ) AS achievements,
                    (SELECT COUNT(*) FROM documents d 
                        WHERE d.user_id = u.id
                    ) AS total_documents,
                    (SELECT COUNT(*) FROM quizzes q 
                        WHERE q.user_id = u.id AND q.completed_at IS NOT NULL
                    ) AS total_quizzes
             FROM users u LEFT JOIN achievements a ON a.user_id = u.id
             WHERE u.id = ?`, 
             [userId]
        );

        const user_progress = {
            points: Number(userAchievementInfo.total_points),
            achievements: userAchievementInfo.achievements,
            currentStreak: Number(userAchievementInfo.current_steak),
            totalDocuments: userAchievementInfo.total_documents,
            totalQuizzes: userAchievementInfo.total_quizzes
        };

        const activitySource =
            `FROM (
                SELECT 'document_uploaded' AS action, d.id AS item_id, d.id AS document_id, d.title, d.upload_date AS created_at
                    FROM documents d 
                    WHERE d.user_id = ?
                UNION ALL
                SELECT 'flashcards_created', f.id, f.document_id, d.title, f.created_at
                    FROM flashcards f 
                    JOIN documents d ON d.id = f.document_id 
                    WHERE f.user_id = ?
                UNION ALL
                SELECT 'quiz_created', q.id, q.document_id, q.title, q.created_at
                    FROM quizzes q 
                    JOIN documents d ON d.id = q.document_id 
                    WHERE q.user_id = ?
                UNION ALL
                SELECT 'fill_in_blank_created', fb.id, fb.document_id, fb.title, fb.created_at
                    FROM fill_blank_sets fb 
                    JOIN documents d ON d.id = fb.document_id 
                    WHERE fb.user_id = ?
                            
             ) activity
             WHERE created_at IS NOT NULL`;

        const activityParams = [userId, userId, userId, userId];


        const [user_activities] = await db.execute(
            `SELECT * ${activitySource}
                ORDER BY created_at DESC,
                action ASC, item_id DESC
             LIMIT 20`, 
             activityParams
        );

        res.status(200).json({
            success: true,
            data: {
                profile: { 
                    username: userAchievementInfo.username, 
                    profile_image: userAchievementInfo.profile_image 
                },
                progress: user_progress,
                activities: user_activities
            }
        });

    } catch (error) {
        console.error("Fail to load the main page/dashboard at the frontend due to: " + error);
        next(error);
    }
}