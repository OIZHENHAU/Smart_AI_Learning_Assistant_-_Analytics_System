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

        await db.execute(
            `
            UPDATE study_sessions
            SET ended_at = NOW(),
                duration_minutes = TIMESTAMPDIFF(MINUTE, started_at, NOW())
            WHERE id = ? AND user_id = ?
            `,
            [sessionId, userId]
        );

        const [rows] = await db.execute(
            `
            SELECT duration_minutes FROM study_sessions WHERE id = ? AND user_id = ?
            `,
            [sessionId, userId]
        );

        const minutesStudied = rows[0]?.duration_minutes || 0;
        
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