import db from '../config/MySQL.js';
import bcrypt from 'bcryptjs';

const PENDING_APPROVAL_ROLES = ['admin'];

const User = {
    //Create User Account
    async create({username, email, password, phone_number, role}) {
        const salt = await bcrypt.genSalt(10);
        const password_hashing = await bcrypt.hash(password, salt);

        //Time when the account was created
        const currentTime = new Date();

        const connection = await db.getConnection();

        try {
            await connection.beginTransaction();

            const safeRole = role || 'student';
            const status = PENDING_APPROVAL_ROLES.includes(safeRole) ? 'pending' : 'active';

            const [result] = await connection.execute(
                `INSERT INTO users (username, email, password_hash, phone_number, created_at, role, status)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [username, email.toLowerCase(), password_hashing, phone_number || null, currentTime, safeRole, status]
            );

            const userId = result.insertId;

            await connection.execute(
                `INSERT INTO achievements (user_id, current_level, total_points, current_rank, current_steak, total_xp)
                VALUES (?, 0, 0, 0, 0, 0)`,
                [userId]
            );

            await connection.commit();

            return userId;

        } catch (error) {
            await connection.rollback();
            console.error("Fail to create the user account at the controller due to: " + error);
            throw error;

        } finally {
            connection.release();
        }
    },

    async getAllUsers({ username, email, role, startDate, endDate } = {}) {
        const connection = await db.getConnection();

        try {
            let query = `SELECT id, username, email, role, status, created_at FROM users`;
            const conditions = [];
            const params = [];

            if (username && username.trim()) {
                conditions.push(`username LIKE ?`);
                params.push(`%${username.trim()}%`);
            }
            if (email && email.trim()) {
                conditions.push(`email LIKE ?`);
                params.push(`%${email.trim()}%`);
            }
            if (role && role.trim()) {
                conditions.push(`role = ?`);
                params.push(role.trim());
            }
            if (startDate) {
                conditions.push(`DATE(created_at) >= ?`);
                params.push(startDate);
            }
            if (endDate) {
                conditions.push(`DATE(created_at) <= ?`);
                params.push(endDate);
            }

            if (conditions.length > 0) {
                query += ` WHERE ` + conditions.join(' AND ');
            }

            query += ` ORDER BY created_at DESC`;

            const [allUser] = await connection.execute(query, params);
            return allUser;

        } catch (error) {
            console.error("Fail to get all the user due to: " + error);
            throw error;

        } finally {
            connection.release();
        }
    },

    async setUserStatus(userId, status) {
        try {
            const [result] = await db.execute(
                `UPDATE users SET status = ? WHERE id = ?`, [status, userId]
            );
            return result;

        } catch (error) {
            console.error("Fail to set the status of the user due to: " + error);
            throw error;
        }
    },

    async findMatchEmail(email) {
        const [rows] = await db.execute(
            `SELECT * FROM users WHERE email = ?`,
            [email.toLowerCase()]
        );

        return rows[0];
    },

    async findMatchPassword(enteredPassword, storedHash) {
        return await bcrypt.compare(enteredPassword, storedHash);
    },

    async findAcountById(userId) {
        const [rows] = await db.execute(
            `SELECT * FROM users WHERE id = ?`, [userId]
        );

        return rows[0];
    },

    async updateUserProfile(userId, {username, email, phone_number, role}) {
        const [result] = await db.execute(
            `UPDATE users
             SET username = ?, email = ?, phone_number = ?, role = ?
             WHERE id = ?`,
             [username, email.toLowerCase(), phone_number || null, role, userId]
        );
        return result;
    },

    //fileName = null removes the picture.
    async setProfileImage(userId, fileName) {
        await db.execute(`UPDATE users SET profile_image = ? WHERE id = ?`, [fileName, userId]);
    },

    async updateNewPassword(userId, newPassword) {
        const salt = await bcrypt.genSalt(10);
        const newHashPassword = await bcrypt.hash(newPassword, salt);

        const [result] = await db.execute(
            `UPDATE users SET password_hash = ? WHERE id = ?`, [newHashPassword, userId]
        );

        return result;
    },

    async deleteUserAccount(userId) {
        const connection = await db.getConnection();

        try {
            await connection.beginTransaction();

            await connection.execute(
                `DELETE o FROM options o
                 JOIN questions q ON o.question_id = q.id
                 JOIN quizzes qz ON q.quiz_id = qz.id
                 WHERE qz.user_id = ?`, [userId]
            );
            await connection.execute(
                `DELETE ua FROM user_answers ua
                 JOIN quizzes qz ON ua.quiz_id = qz.id
                 WHERE qz.user_id = ?`, [userId]
            );
            await connection.execute(
                `DELETE q FROM questions q
                 JOIN quizzes qz ON q.quiz_id = qz.id
                 WHERE qz.user_id = ?`, [userId]
            );
            await connection.execute(
                `DELETE FROM quizzes WHERE user_id = ?`, [userId]
            );

            //Flashcard-related data
            await connection.execute(
                `DELETE fi FROM flashcard_items fi
                 JOIN flashcards f ON fi.flashcard_id = f.id
                 WHERE f.user_id = ?`, [userId]
            );
            await connection.execute(
                `DELETE FROM flashcards WHERE user_id = ?`, [userId]
            );

            await connection.execute(
                `DELETE FROM fill_blank_sets WHERE user_id = ?`, [userId]
            );

            await connection.execute(
                `DELETE FROM event_reminders WHERE user_id = ?`, [userId]
            );
            await connection.execute(
                `DELETE FROM calendar_events WHERE user_id = ?`, [userId]
            );

            await connection.execute(
                `DELETE m FROM messages m
                 JOIN chat_histories ch ON m.chat_id = ch.id
                 WHERE ch.user_id = ?`, [userId]
            );
            await connection.execute(
                `DELETE rc FROM relevant_chunks rc
                 JOIN chat_histories ch ON rc.chat_id = ch.id
                 WHERE ch.user_id = ?`, [userId]
            );
            await connection.execute(
                `DELETE FROM chat_histories WHERE user_id = ?`, [userId]
            );

            await connection.execute(
                `DELETE dc FROM document_chunks dc
                 JOIN documents d ON dc.document_id = d.id
                 WHERE d.user_id = ?`, [userId]
            );
            await connection.execute(
                `DELETE FROM documents WHERE user_id = ?`, [userId]
            );

            //Study session and gamification data
            await connection.execute(
                `DELETE FROM study_sessions WHERE user_id = ?`, [userId]
            );
            await connection.execute(
                `DELETE FROM unlocked_features WHERE user_id = ?`, [userId]
            );
            await connection.execute(
                `DELETE FROM achievements WHERE user_id = ?`, [userId]
            );
            await connection.execute(
                `DELETE FROM badges WHERE user_id = ?`, [userId]
            );
            await connection.execute(
                `DELETE FROM daily_goal WHERE user_id = ?`, [userId]
            );

            //Finally delete the user row
            const [result] = await connection.execute(
                `DELETE FROM users WHERE id = ?`, [userId]
            );

            await connection.commit();
            return result;

        } catch (error) {
            await connection.rollback();
            throw error;

        } finally {
            connection.release();
        }
    },

    async saveResetToken(userId, tokenHash) {
        await db.execute(
            `UPDATE users
            SET reset_token_hash = ?, reset_token_expires = DATE_ADD(NOW(), INTERVAL 15 MINUTE)
            WHERE id = ?`,
            [tokenHash, userId]
        );
    },

    async findIsValidResetToken(tokenHash) {
        const [rows] = await db.execute(
            `SELECT * FROM users WHERE reset_token_hash = ? AND reset_token_expires > NOW()`,
            [tokenHash]
        );
        return rows[0];
    },

    async clearResetToken(userId) {
        await db.execute(
            `UPDATE users SET reset_token_hash = NULL, reset_token_expires = NULL WHERE id = ?`,
            [userId]
        );
    }
};

export default User;

