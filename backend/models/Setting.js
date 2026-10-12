import db from '../config/MySQL.js';

//The events a daily goal can track. Each key is an eventType passed to Achievement.updateDailyGoalProgress().
export const DAILY_GOAL = [
    { key: 'quiz', label: 'Quizzes completed' },
    { key: 'study_time', label: 'Minutes studied' },
    { key: 'chat', label: 'Messages sent to the AI assistant' },
    { key: 'point', label: 'Points gained' },
    { key: 'upload', label: 'Documents uploaded' }
];

export const GOAL_ICON = ['flame', 'book', 'target', 'compass', 'message', 'star', 'award', 'rotate'];

const deleteMissingRow = async (connection, table, keepId) => {
    if (keepId.length === 0) {
        await connection.execute(`DELETE FROM ${table}`);
        return;
    }

    await connection.execute(
        `DELETE FROM ${table} WHERE id NOT IN (${keepId.map(() => '?').join(', ')})`,
        keepId
    );
};

//Give every user (or one user) a row for each daily goal and badge they do not have yet
const addMissingRows = async (connection, userId = null) => {
    const userFilter = userId ? `AND u.id = ?` : ``;
    const params = userId ? [userId] : [];

    await connection.execute(
        `INSERT INTO daily_goal
            (user_id, info_id, goal_description, goal_icon, main_focus, num_achieve, number_complete, completed, last_reset)
        SELECT u.id, d.id, d.description, d.goal_icon, d.main_focus, d.num_achieve, 0, FALSE, NOW()
        FROM users u
        CROSS JOIN daily_goal_info d
        LEFT JOIN daily_goal dg ON dg.user_id = u.id AND dg.info_id = d.id
        WHERE dg.id IS NULL ${userFilter}`,
        params
    );

    await connection.execute(
        `INSERT INTO badges
            (user_id, info_id, title, image_path, badge_description, requirement_type, specific_type, target_value, current_value, is_unlocked)
        SELECT u.id, d.id, d.title, d.image_path, d.description, d.metric, '', d.target_value, 0, FALSE
        FROM users u
        CROSS JOIN badge_info d
        LEFT JOIN badges b ON b.user_id = u.id AND b.info_id = d.id
        WHERE b.id IS NULL ${userFilter}`,
        params
    );
};

//Copy the edited title, description, icon, image and target into the rows users already have
const refreshExistingRows = async (connection) => {
    await connection.execute(
        `UPDATE daily_goal dg
        JOIN daily_goal_info d ON d.id = dg.info_id
        SET dg.goal_description = d.description,
            dg.goal_icon = d.goal_icon,
            dg.main_focus = d.main_focus,
            dg.num_achieve = d.num_achieve,
            dg.completed = (dg.number_complete >= d.num_achieve),
            dg.number_complete = LEAST(dg.number_complete, d.num_achieve)`
    );

    await connection.execute(
        `UPDATE badges b
        JOIN badge_info d ON d.id = b.info_id
        SET b.title = d.title,
            b.image_path = d.image_path,
            b.badge_description = d.description,
            b.requirement_type = d.metric,
            b.target_value = d.target_value`
    );
};

const Setting = {
    async getInfo() {
        const [dailyGoals] = await db.execute(`SELECT * FROM daily_goal_info ORDER BY id ASC`);
        const [badges] = await db.execute(`SELECT * FROM badge_info ORDER BY id ASC`);

        return { dailyGoals, badges };
    },

    //Replace the whole list of daily goals and badges, then copy it to every user.
    //Returns the image paths that are no longer used, so the controller can delete the files.
    async saveInfo({ dailyGoals, badges }) {
        const connection = await db.getConnection();

        try {
            await connection.beginTransaction();

            //Daily goals
            const [goalRows] = await connection.execute(`SELECT id FROM daily_goal_info`);
            const goalIds = new Set(goalRows.map((row) => row.id));

            await deleteMissingRow(connection, 'daily_goal_info', dailyGoals.filter((goal) => goalIds.has(goal.id)).map((goal) => goal.id));

            for (const goal of dailyGoals) {
                const values = [goal.description, goal.mainFocus, goal.numAchieve, goal.goalIcon];

                if (goalIds.has(goal.id)) {
                    await connection.execute(
                        `UPDATE daily_goal_info
                        SET description = ?, main_focus = ?, num_achieve = ?, goal_icon = ?
                        WHERE id = ?`,
                        [...values, goal.id]
                    );

                } else {
                    await connection.execute(
                        `INSERT INTO daily_goal_info (description, main_focus, num_achieve, goal_icon)
                        VALUES (?, ?, ?, ?)`,
                        values
                    );
                }
            }

            //Badges
            const [badgeRows] = await connection.execute(`SELECT id, image_path FROM badge_info`);
            const oldImages = new Map(badgeRows.map((row) => [row.id, row.image_path]));
            const keptImages = new Set();

            await deleteMissingRow(connection, 'badge_info', badges.filter((badge) => oldImages.has(badge.id)).map((badge) => badge.id));

            for (const badge of badges) {
                const imagePath = badge.newImagePath || oldImages.get(badge.id);

                if (!imagePath) {
                    throw new Error(`The badge "${badge.title}" has no image.`);
                }
                keptImages.add(imagePath);

                const values = [badge.title, badge.description, imagePath, badge.metric, badge.targetValue];

                if (oldImages.has(badge.id)) {
                    await connection.execute(
                        `UPDATE badge_info
                        SET title = ?, description = ?, image_path = ?, metric = ?, target_value = ?
                        WHERE id = ?`,
                        [...values, badge.id]
                    );

                } else {
                    await connection.execute(
                        `INSERT INTO badge_info (title, description, image_path, metric, target_value)
                        VALUES (?, ?, ?, ?, ?)`,
                        values
                    );
                }
            }

            await addMissingRows(connection);
            await refreshExistingRows(connection);

            await connection.commit();

            return [...oldImages.values()].filter((imagePath) => !keptImages.has(imagePath));

        } catch (error) {
            await connection.rollback();
            console.error("Fail to save the daily goals and badges at the Setting due to: " + error);
            throw error;

        } finally {
            connection.release();
        }
    },

    //Used when an account is created, so the new user gets the current daily goals and badges
    async syncUser(userId) {
        const connection = await db.getConnection();

        try {
            await addMissingRows(connection, userId);
            return true;

        } catch (error) {
            console.error("Fail to give the user the daily goals and badges at the Setting due to: " + error);
            throw error;

        } finally {
            connection.release();
        }
    }
};

export default Setting;
