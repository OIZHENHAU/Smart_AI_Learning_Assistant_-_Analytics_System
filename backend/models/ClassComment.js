import db from '../config/MySQL.js';
import { STAFF_ROLES } from '../utils/ClassAccess.js';

const PAGE_SIZE = 10;

const plain = (html) => (html || '').replace(/<[^>]*>/g, ' ').toLowerCase();
const localDay = (value) => {
    const d = new Date(value);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const toMessage = (row) => ({
    id: row.id, parent_id: row.parent_id ?? null, author_id: row.author_id, author_name: row.author_name,
    author_role: row.author_role ?? null, title: row.title ?? null, content: row.content, created_at: row.created_at, updated_at: row.updated_at
});

//Every comment in a class, from problem-set questions, videos and documents, as one list of conversations.
//Staff get everything; a student only gets their own messages and the staff's. The filtering is done here.
const ClassComment = {
    //One conversation per student per question.
    async questionThreads(classId, viewerId, canManage) {
        const [rows] = await db.execute(
            `SELECT c.id, c.parent_id, c.student_id, c.author_id, u.username AS author_name, u.role AS author_role, c.content, c.created_at, c.updated_at,
                    q.id AS question_id, q.position, q.title AS question_title, p.id AS set_id, p.title AS set_title,
                    s.username AS student_name, a.id AS attempt_id
             FROM problem_set_question_comments c
             JOIN users u ON u.id = c.author_id
             JOIN problem_set_questions q ON q.id = c.question_id
             JOIN problem_sets p ON p.id = q.problem_set_id
             LEFT JOIN users s ON s.id = COALESCE(c.student_id, c.author_id)
             LEFT JOIN problem_set_attempts a ON a.problem_set_id = p.id AND a.user_id = COALESCE(c.student_id, c.author_id)
             WHERE p.class_id = ?${canManage ? '' : ` AND p.status = 'published'`}
             ORDER BY c.created_at ASC, c.id ASC`, [classId]
        );

        const threads = new Map();
        for (const row of rows.filter((r) => r.parent_id === null)) {
            const ownerId = row.student_id ?? row.author_id;
            if (!canManage && ownerId !== viewerId) continue;
            threads.set(row.id, {
                key: `problem_set-${row.id}`, source: 'problem_set',
                title: `${row.set_title}: Question ${row.position}${row.question_title ? `: ${row.question_title}` : ''}`,
                owner_name: row.student_name, isPrivate: true, setId: row.set_id, questionId: row.question_id,
                studentId: ownerId, attemptId: row.attempt_id, threadId: row.id, messages: [toMessage(row)]
            });
        }
        rows.filter((r) => r.parent_id !== null).forEach((r) => threads.get(r.parent_id)?.messages.push(toMessage(r)));
        return [...threads.values()];
    },

    //Staff: one card per video for the public comments, plus one per student for each private conversation.
    //Student: one card per video with the public comments and their own private conversation together.
    async videoThreads(classId, viewerId, canManage) {
        const [rows] = await db.execute(
            `SELECT c.id, c.author_id, u.username AS author_name, u.role AS author_role, c.student_id, s.username AS student_name, c.visibility,
                    c.content, c.created_at, c.updated_at, v.id AS video_id, v.title AS video_title, o.username AS owner_name
             FROM class_video_comments c
             JOIN users u ON u.id = c.author_id
             LEFT JOIN users s ON s.id = c.student_id
             JOIN class_videos v ON v.id = c.video_id
             JOIN users o ON o.id = v.author_id
             WHERE v.class_id = ?${canManage ? '' : ` AND v.status = 'published' AND (c.visibility = 'everyone' OR c.student_id = ?)`}
             ORDER BY c.created_at ASC, c.id ASC`, canManage ? [classId] : [classId, viewerId]
        );

        const threads = new Map();
        for (const row of rows) {
            const isPrivate = canManage && row.visibility === 'private';
            const key = isPrivate ? `video-${row.video_id}-student-${row.student_id}` : `video-${row.video_id}`;
            if (!threads.has(key)) {
                threads.set(key, {
                    key, source: 'video', title: row.video_title, owner_name: isPrivate ? row.student_name : row.owner_name,
                    isPrivate, videoId: row.video_id, studentId: isPrivate ? row.student_id : null, threadId: null, messages: []
                });
            }
            threads.get(key).messages.push(toMessage(row));
        }
        return [...threads.values()];
    },

    //One card per document thread. A student gets the threads they wrote in or that staff started,
    //and inside them only their own messages and the staff's.
    async documentThreads(classId, viewerId, canManage) {
        const [rows] = await db.execute(
            `SELECT c.id, c.parent_id, c.author_id, u.username AS author_name, u.role AS author_role, c.title, c.content,
                    c.created_at, c.updated_at, d.id AS document_id, d.title AS document_title
             FROM class_document_comments c
             JOIN users u ON u.id = c.author_id
             JOIN class_documents d ON d.id = c.document_id
             WHERE d.class_id = ?
             ORDER BY c.created_at ASC, c.id ASC`, [classId]
        );

        const visible = (row) => canManage || row.author_id === viewerId || STAFF_ROLES.includes(row.author_role);
        const threads = [];
        for (const head of rows.filter((r) => r.parent_id === null)) {
            const all = [head, ...rows.filter((r) => r.parent_id === head.id)];
            const mine = canManage || STAFF_ROLES.includes(head.author_role) || all.some((r) => r.author_id === viewerId);
            if (!mine) continue;
            threads.push({
                key: `document-${head.id}`, source: 'document', title: `${head.document_title}: ${head.title}`,
                owner_name: head.author_name, isPrivate: false, documentId: head.document_id, threadId: head.id,
                messages: all.filter(visible).map(toMessage)
            });
        }
        return threads;
    },

    //filters: search (title or message text), name (staff only), startDate / endDate (any message in the range).
    //Returns one page: { items, total, page, totalPages }, most recently active conversation first.
    async getFeed(classId, { viewerId, canManage, search, name, startDate, endDate, page }) {
        const threads = [
            ...await this.questionThreads(classId, viewerId, canManage),
            ...await this.videoThreads(classId, viewerId, canManage),
            ...await this.documentThreads(classId, viewerId, canManage)
        ].filter((thread) => thread.messages.length > 0);

        const term = (search || '').trim().toLowerCase();
        const who = canManage ? (name || '').trim().toLowerCase() : '';

        const matched = threads
            .filter((t) => !term || t.title.toLowerCase().includes(term) || t.messages.some((m) => plain(m.content).includes(term)))
            .filter((t) => !who || (t.owner_name || '').toLowerCase().includes(who) || t.messages.some((m) => m.author_name.toLowerCase().includes(who)))
            .filter((t) => (!startDate && !endDate) || t.messages.some((m) => {
                const day = localDay(m.created_at);
                return (!startDate || day >= startDate) && (!endDate || day <= endDate);
            }))
            .sort((a, b) => new Date(b.messages.at(-1).created_at) - new Date(a.messages.at(-1).created_at));

        const totalPages = Math.max(1, Math.ceil(matched.length / PAGE_SIZE));
        const current = Math.min(Math.max(1, Number(page) || 1), totalPages);
        return { items: matched.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE), total: matched.length, page: current, totalPages };
    }
};

export default ClassComment;
