import db from '../config/MySQL.js';

const QUIZ_PASS_SCORE = 50;

//The things a badge can track. Every key must be returned by getBadgesTrackingInfo().
export const BADGE_TRACK_INFO = [
    { key: 'quizzesCompleted', label: 'Quizzes completed' },
    { key: 'questionsAnswered', label: 'Questions answered' },
    { key: 'flashcardsReviewed', label: 'Flashcards reviewed' },
    { key: 'longestStreak', label: 'Longest study streak (days)' },
    { key: 'quizzesAbove90', label: 'Quizzes scored 90% and more' },
    { key: 'perfectQuizzes', label: 'Quizzes scored 100%' },
    { key: 'bestImprovement', label: 'Best score improvement on a document (%)' },
    { key: 'topicsStudied', label: 'Different topics studied' },
    { key: 'summariesGenerated', label: 'Summaries generated' },
    { key: 'chatMessages', label: 'Messages sent to the AI tutor' },
    { key: 'comebacks', label: 'Documents passed after failing' }
];

//pastDayRecord = distinct active days as "days before today", ascending. Example: [0, 1, 2, 5, 6]
export const computeStreaks = (pastDayRecord) => {
    //The longest runTrack seen so far.
    let longestDaySteak = 0;
    // The length of the streak being counted right now in the loop.
    let runTrack = 0;
    // the current user streak.
    let currentStreak = 0;

    pastDayRecord.forEach((day, i) => {
        if (i > 0 && day === pastDayRecord[i - 1] + 1) {
            runTrack += 1;

        } else {
            runTrack = 1;
        }

        if (runTrack > longestDaySteak) {
            longestDaySteak = runTrack;
        }

        //The first run is the current streak, as long as it reaches today or yesterday
        if (i === runTrack - 1 && pastDayRecord[0] <= 1) {
            currentStreak = runTrack;
        }
    });

    return { currentStreak, longestDaySteak };

};

const Badge = {
    async getBadgesTrackingInfo(userId) {
        const queries = {
            quiz: db.execute(
                `SELECT COUNT(*) AS quizzesCompleted,
                    COALESCE(SUM(score >= 90), 0) AS quizzesAbove90,
                    COALESCE(SUM(score >= 100), 0) AS perfectQuizzes
                FROM quizzes
                WHERE user_id = ? AND completed_at IS NOT NULL`,
                [userId]
            ),
            question: db.execute(
                `SELECT COUNT(*) AS questionsAnswered
                FROM user_answers ua
                JOIN quizzes qz ON qz.id = ua.quiz_id
                WHERE qz.user_id = ?`,
                [userId]
            ),
            flashcard: db.execute(
                `SELECT COUNT(*) AS flashcardsReviewed
                FROM flashcard_items fi
                JOIN flashcards f ON f.id = fi.flashcard_id
                WHERE f.user_id = ? AND fi.review_count > 0`,
                [userId]
            ),
            topic: db.execute(
                `SELECT COUNT(DISTINCT d.topic) AS topicsStudied
                FROM quizzes qz
                JOIN documents d ON d.id = qz.document_id
                WHERE qz.user_id = ? AND qz.completed_at IS NOT NULL`,
                [userId]
            ),
            chat: db.execute(
                `SELECT COUNT(*) AS chatMessages
                FROM messages m
                JOIN chat_histories ch ON ch.id = m.chat_id
                WHERE ch.user_id = ? AND m.role = 'user'`,
                [userId]
            ),
            summary: db.execute(
                `SELECT summary_count AS summariesGenerated
                FROM achievements WHERE user_id = ?`,
                [userId]
            ),
            retake: db.execute(
                `SELECT COALESCE(MAX(later.score - earlier.score), 0) AS bestImprovement,
                        COALESCE(SUM(earlier.score < ? AND later.score >= ?), 0) AS comebacks
                FROM quizzes earlier
                JOIN quizzes later
                    ON later.document_id = earlier.document_id
                    AND later.user_id = earlier.user_id
                    AND later.completed_at > earlier.completed_at
                WHERE earlier.user_id = ? AND earlier.completed_at IS NOT NULL`,
                [QUIZ_PASS_SCORE, QUIZ_PASS_SCORE, userId]
            ),
            day: db.execute(
                `SELECT DISTINCT DATEDIFF(CURDATE(), day) AS days_ago
                FROM (
                    SELECT DATE(started_at) AS day
                    FROM study_sessions WHERE user_id = ? AND started_at IS NOT NULL
                ) activity
                ORDER BY days_ago ASC`,
                [userId]
            )
        };

        const result = await Promise.all(Object.values(queries));
        const data = Object.fromEntries(
            Object.keys(queries).map((name, i) => [name, result[i][0]])
        );

        const streak = computeStreaks(data.day.map((row) => Number(row.days_ago)));

        return {
            quizzesCompleted: data.quiz[0].quizzesCompleted,
            quizzesAbove90: data.quiz[0].quizzesAbove90,
            perfectQuizzes: data.quiz[0].perfectQuizzes,
            questionsAnswered: data.question[0].questionsAnswered,
            flashcardsReviewed: data.flashcard[0].flashcardsReviewed,
            topicsStudied: data.topic[0].topicsStudied,
            chatMessages: data.chat[0].chatMessages,
            summariesGenerated: data.summary[0]?.summariesGenerated || 0,
            bestImprovement: data.retake[0].bestImprovement,
            comebacks: data.retake[0].comebacks,
            currentStreak: streak.currentStreak,
            longestStreak: streak.longestDaySteak
        }
    },

    //Recalculate the progress of every badge the user has. requirement_type holds the tracking key.
    async updateBadgeProgress(userId) {
        const badge_info = await Badge.getBadgesTrackingInfo(userId);

        const [badgeRows] = await db.execute(
            `SELECT id, requirement_type, target_value
            FROM badges
            WHERE user_id = ? AND info_id IS NOT NULL`,
            [userId]
        );

        for (const badge of badgeRows) {
            const currentValue = Math.min(Number(badge_info[badge.requirement_type]) || 0, badge.target_value);
            const isReached = currentValue >= badge.target_value ? 1 : 0;

            //A badge that is already unlocked stays unlocked
            await db.execute(
                `UPDATE badges
                SET current_value = ?, is_unlocked = (is_unlocked OR ?), updated_at = NOW()
                WHERE id = ?`,
                [currentValue, isReached, badge.id]
            );
        }

        await db.execute(
            `UPDATE achievements SET current_steak = ?
            WHERE user_id = ?`,
            [badge_info.currentStreak, userId]
        );

        return true;
    },

    async addSummaryCount(userId) {
        await db.execute(
            `UPDATE achievements SET summary_count = summary_count + 1
            WHERE user_id = ?`,
            [userId]
        );
    }
};

export default Badge;
