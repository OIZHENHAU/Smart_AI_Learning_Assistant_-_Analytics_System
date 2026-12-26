import Achievement from '../models/Achievement.js';
import db from '../config/MySQL.js';

//Get user's learning statistics GET /api/progress/dashboard
export const getDashboard = async (req, res, next) => {
    try {
        const userId = req.user.id;
        let weeklyRows = [];
        let timePatternRows = [];

        try {
            const [weekly] = await db.execute(
                `SELECT DAYNAME(started_at) AS day,
                        ROUND(SUM(duration_minutes) / 60, 1) AS hours
                 FROM study_sessions
                 WHERE user_id = ? AND started_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
                   AND ended_at IS NOT NULL
                 GROUP BY DAY(started_at), DAYNAME(started_at)
                 ORDER BY DAY(started_at) ASC`,
                [userId]
            );
            weeklyRows = weekly;

            const [timePattern] = await db.execute(
                `SELECT
                    CASE
                        WHEN HOUR(started_at) BETWEEN 5 AND 11 THEN 'Morning'
                        WHEN HOUR(started_at) BETWEEN 12 AND 17 THEN 'Afternoon'
                        ELSE 'Evening'
                    END AS time_of_day,
                    COUNT(*) AS session_count
                 FROM study_sessions
                 WHERE user_id = ? AND ended_at IS NOT NULL
                 GROUP BY time_of_day`,
                [userId]
            );

            timePatternRows = timePattern;
            
        } catch (sessionErr) {
            console.warn("Study session data unavailable:", sessionErr.message);
        }

        res.status(200).json({
            success: true,
            data: {
                weekly_activity: weeklyRows,
                study_time_pattern: timePatternRows
            }
        });

    } catch (error) {
        console.error("Fail to load the user's learning statistics due to: " + error);
        next(error);
    }
}

//Start a study session POST /api/progress/sesson/start
export const startSession = async (req, res, next) => {
    try {
        const userId = req.user.id;

        const [result] = await db.execute(
            `INSERT INTO study_sessions (user_id, started_at)
            VALUES (?, NOW())`,
            [userId]
        );

        res.status(201).json({
            success: true,
            data: {
                sessionId: result.insertId
            },
            message: "Study session started successfully.",
            statsuCode: 201
        });

    } catch (error) {
        console.error("Fail to start study session due to: " + error);
        next(error);
    }
}

//.End the study session PATCH /api/progress/session/:sessionId/end
export const endSession = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { sessionId } = req.params;

        const connection = await db.getConnection();
        let minutesStudied = 0;

        try {
            await connection.beginTransaction();

            //Minutes already counted before this update (FOR UPDATE stops double counting)
            const [before] = await connection.execute(
                `SELECT duration_minutes FROM study_sessions WHERE id = ? AND user_id = ? FOR UPDATE`,
                [sessionId, userId]
            );

            await connection.execute(
                `UPDATE study_sessions
                SET ended_at = NOW(),
                    duration_minutes = TIMESTAMPDIFF(MINUTE, started_at, NOW())
                WHERE id = ? AND user_id = ?`,
                [sessionId, userId]
            );

            const [after] = await connection.execute(
                `SELECT duration_minutes FROM study_sessions WHERE id = ? AND user_id = ?`,
                [sessionId, userId]
            );

            await connection.commit();

            //A reloaded page ends the same session again, so only add the new minutes
            minutesStudied = (after[0]?.duration_minutes || 0) - (before[0]?.duration_minutes || 0);

        } catch (error) {
            await connection.rollback();
            throw error;

        } finally {
            connection.release();
        }
        
        // Update the user's daily goal progress based on the study session duration
        if (minutesStudied > 0) {
            await Achievement.updateDailyGoalProgress({ userId, eventType: 'study_time', amount: minutesStudied });
        }

        res.status(200).json({
            success: true,
            message: "Study session ended successfully.",
            statusCode: 200
        });

    } catch (error) {
        console.error("Fail to end the study session due to: " + error);
        next(error);
    }
}

export const getTopicList = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { search, startDate, endDate } = req.query;

        const limitNumOfTopics = 10;
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const offset = (page - 1) * limitNumOfTopics;

        let whereClause = `WHERE d.user_id = ? AND d.topic IS NOT NULL AND d.topic != ''`;
        const params = [userId];

        if (search && search.trim()) {
            const searchTerm = `%${search.trim()}%`;
            whereClause += ` AND (d.topic LIKE ? OR d.title LIKE ?)`;
            params.push(searchTerm, searchTerm);
        }

        //Start date search bar
        if (startDate) {
            whereClause += ` AND DATE(d.upload_date) >= ?`;
            params.push(startDate);
        }

        //End date search bar
        if (endDate) {
            whereClause += ` AND DATE(d.upload_date) <= ?`;
            params.push(endDate);
        }

        const [countTopicRows] = await db.execute(
            `SELECT COUNT(DISTINCT d.topic) AS total FROM documents d ${whereClause}`,
            params
        );

        //limitNumOfTopics and offset are integers built above, so they are safe to put directly into the query
        const [topicRows] = await db.execute(
            `SELECT d.topic,
                MIN(d.upload_date) AS upload_date,
                COUNT(*) AS document_count
             FROM documents d
             ${whereClause}
             GROUP BY d.topic
             ORDER BY MIN(d.upload_date) DESC
             LIMIT ${limitNumOfTopics} OFFSET ${offset}`,
            params
        );

        const totalTopics = countTopicRows[0].total;

        res.status(200).json({
            success: true,
            message: "Topic list fetched successfully.",
            statusCode: 200,
            data: topicRows,
            pagination: {
                totalPages: Math.ceil(totalTopics / limitNumOfTopics),
                totalTopics: totalTopics,
                page: page,
                limit: limitNumOfTopics
            }
        });

    } catch (error) {
        console.error("Fail to fetch topic list from the document due to: " + error);
        next(error);
    }

};

//GET get all the sub-topic and the quiz history for that main topic of the document GET /api/progress/topics/detail?topic=
export const getSubTopicAndHistoryDetails = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { topic } = req.query;

        const [subTopicRows] = await db.execute(
            `SELECT 
                q.topic, 
                COUNT(*) AS total_questions,
                SUM(ua.is_correct) AS correct_answers,
                ROUND((SUM(ua.is_correct) / COUNT(*)) * 100) AS overall_percentage
            FROM questions q
            JOIN user_answers ua ON ua.question_id = q.id
            JOIN quizzes qz ON qz.id = q.quiz_id
            JOIN documents d ON d.id = qz.document_id
            WHERE qz.user_id = ?
                AND d.topic = ?
                AND q.topic IS NOT NULL
                AND q.topic != ''
            GROUP BY q.topic
            ORDER BY overall_percentage ASC`,
            [userId, topic]
        );

        const [quizRows] = await db.execute(
            `SELECT qz.id, qz.title, qz.score, qz.total_questions, qz.completed_at
            FROM quizzes qz
            JOIN documents d ON d.id = qz.document_id
            WHERE qz.user_id = ? AND d.topic = ? AND qz.completed_at IS NOT NULL
            ORDER BY qz.completed_at DESC`,
            [userId, topic]
        );

        res.status(200).json({
            success: true,
            data: {
                sub_topics: subTopicRows,
                quizzes: quizRows
            }
        });

    } catch (error) {
        console.error("Fail to fetch sub-topics and history details due to: " + error);
        next(error);
    }
};