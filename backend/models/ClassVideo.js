import db from '../config/MySQL.js';

const SELECT_VIDEO = `SELECT v.id, v.class_id, v.author_id, u.username AS author_name, v.title, v.file_name,
                             v.original_name, v.file_size, v.status, v.created_at, v.published_at
                      FROM class_videos v JOIN users u ON u.id = v.author_id`;

//student_id = the student a private comment belongs to (their own, or a staff reply to them); NULL when it's for everyone.
const SELECT_COMMENT = `SELECT c.id, c.video_id, c.author_id, u.username AS author_name, c.student_id, s.username AS student_name,
                               c.content, c.visibility, c.created_at, c.updated_at
                        FROM class_video_comments c
                        JOIN users u ON u.id = c.author_id
                        LEFT JOIN users s ON s.id = c.student_id`;

const ClassVideo = {
    async createDraft({ classId, authorId, title }) {
        const [result] = await db.execute(
            `INSERT INTO class_videos (class_id, author_id, title, status, created_at) VALUES (?, ?, ?, 'draft', ?)`,
            [classId, authorId, title, new Date()]
        );
        return result.insertId;
    },

    //Staff see every video; students only the published ones. watched = whether this viewer has started it.
    async getAllForClass(classId, { includeDrafts, title, startDate, endDate, viewerId } = {}) {
        let query = `SELECT v.id, v.title, v.status, v.created_at, v.published_at, u.username AS author_name,
                            (w.user_id IS NOT NULL) AS watched
                     FROM class_videos v
                     JOIN users u ON u.id = v.author_id
                     LEFT JOIN class_video_views w ON w.video_id = v.id AND w.user_id = ?
                     WHERE v.class_id = ?`;
        const params = [viewerId, classId];

        if (!includeDrafts) query += ` AND v.status = 'published'`;
        if (title && title.trim()) { query += ` AND v.title LIKE ?`; params.push(`%${title.trim()}%`); }
        if (startDate) { query += ` AND DATE(v.created_at) >= ?`; params.push(startDate); }
        if (endDate) { query += ` AND DATE(v.created_at) <= ?`; params.push(endDate); }

        const [rows] = await db.execute(`${query} ORDER BY COALESCE(v.published_at, v.created_at) ASC, v.id ASC`, params);
        return rows.map((row) => ({ ...row, watched: !!row.watched }));
    },

    async getById(videoId) {
        const [rows] = await db.execute(`${SELECT_VIDEO} WHERE v.id = ?`, [videoId]);
        return rows[0];
    },

    //Saves the title, a newly uploaded file when there is one, and publishes when asked.
    //file = { fileName, originalName, fileSize } | null (null keeps the current video).
    async save(videoId, { title, file, publish }) {
        const sets = ['title = ?'];
        const params = [title];
        if (file) {
            sets.push('file_name = ?', 'original_name = ?', 'file_size = ?');
            params.push(file.fileName, file.originalName, file.fileSize);
        }
        if (publish) {
            sets.push(`status = 'published'`, 'published_at = COALESCE(published_at, ?)');
            params.push(new Date());
        }
        await db.execute(`UPDATE class_videos SET ${sets.join(', ')} WHERE id = ?`, [...params, videoId]);
    },

    async deleteVideo(videoId) {
        await db.execute(`DELETE FROM class_videos WHERE id = ?`, [videoId]); //comments and views cascade
    },

    //Read before a class is deleted: the rows cascade away, but not the video files.
    async getFileNamesByClass(classId) {
        const [rows] = await db.execute(`SELECT file_name FROM class_videos WHERE class_id = ? AND file_name IS NOT NULL`, [classId]);
        return rows.map((row) => row.file_name);
    },

    async markWatched(videoId, userId) {
        const now = new Date();
        await db.execute(
            `INSERT INTO class_video_views (video_id, user_id, first_watched_at, last_watched_at) VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE last_watched_at = VALUES(last_watched_at)`,
            [videoId, userId, now, now]
        );
    },

    //Newest first. Staff get every comment; a student gets the public ones plus their own private conversation.
    //The filter is here on the server, so another student's comments are never sent at all.
    async getComments(videoId, { viewerId, canManage }) {
        const [rows] = canManage
            ? await db.execute(`${SELECT_COMMENT} WHERE c.video_id = ? ORDER BY c.created_at DESC, c.id DESC`, [videoId])
            : await db.execute(
                `${SELECT_COMMENT} WHERE c.video_id = ? AND (c.visibility = 'everyone' OR c.student_id = ?)
                 ORDER BY c.created_at DESC, c.id DESC`, [videoId, viewerId]
            );
        return rows;
    },

    async getCommentById(commentId) {
        const [rows] = await db.execute(`${SELECT_COMMENT} WHERE c.id = ?`, [commentId]);
        return rows[0];
    },

    //Whether this student has a private conversation on the video (staff can only reply into an existing one).
    async hasConversation(videoId, studentId) {
        const [rows] = await db.execute(
            `SELECT 1 FROM class_video_comments WHERE video_id = ? AND student_id = ? LIMIT 1`, [videoId, studentId]
        );
        return rows.length > 0;
    },

    async createComment({ videoId, authorId, studentId = null, content, visibility }) {
        const [result] = await db.execute(
            `INSERT INTO class_video_comments (video_id, author_id, student_id, content, visibility, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
            [videoId, authorId, studentId, content, visibility, new Date()]
        );
        return result.insertId;
    },

    async updateComment(commentId, content) {
        await db.execute(`UPDATE class_video_comments SET content = ?, updated_at = ? WHERE id = ?`, [content, new Date(), commentId]);
    },

    async deleteComment(commentId) {
        await db.execute(`DELETE FROM class_video_comments WHERE id = ?`, [commentId]);
    }
};

export default ClassVideo;
