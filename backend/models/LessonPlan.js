import db from '../config/MySQL.js';

const ITEM_TYPES = ['video', 'problem_set', 'document'];

//A lesson plan is a folder of links to the class's videos, problem sets and documents. Only the links are stored,
//so an item's current title and dates are looked up every time the plans are read.
const LessonPlan = {
    ITEM_TYPES,

    //Everything in the class that a lesson plan can link to, by type and id:
    //{ video: Map(id -> item), problem_set: Map, document: Map }, item = { id, title, published, startAt, endAt }.
    async getLinkableItems(classId) {
        const [videos] = await db.execute(
            `SELECT id, title, status, published_at, created_at FROM class_videos WHERE class_id = ? ORDER BY created_at ASC`, [classId]
        );
        const [sets] = await db.execute(
            `SELECT p.id, p.title, p.status, p.published_at, p.created_at, a.expiry_date
             FROM problem_sets p LEFT JOIN problem_set_achievements a ON a.problem_set_id = p.id
             WHERE p.class_id = ? ORDER BY p.created_at ASC`, [classId]
        );
        const [documents] = await db.execute(
            `SELECT id, title, created_at FROM class_documents WHERE class_id = ? ORDER BY created_at ASC`, [classId]
        );

        return {
            video: new Map(videos.map((v) => [v.id, {
                id: v.id, title: v.title, published: v.status === 'published', startAt: v.published_at || v.created_at, endAt: null
            }])),
            problem_set: new Map(sets.map((p) => [p.id, {
                id: p.id, title: p.title, published: p.status === 'published', startAt: p.published_at || p.created_at, endAt: p.expiry_date || null
            }])),
            document: new Map(documents.map((d) => [d.id, {
                id: d.id, title: d.title, published: true, startAt: d.created_at, endAt: null
            }]))
        };
    },

    //The class's lesson plans in date order, each with its items resolved to their current title and dates.
    //A link whose item was deleted is skipped; students also don't get items that aren't published yet.
    //search matches the plan title or any of its item titles.
    async getPlans(classId, { canManage, search, startDate, endDate } = {}) {
        let query = `SELECT lp.id, lp.title, DATE_FORMAT(lp.plan_date, '%Y-%m-%d') AS plan_date, lp.created_at, u.username AS author_name
                     FROM class_lesson_plans lp JOIN users u ON u.id = lp.author_id
                     WHERE lp.class_id = ?`;
        const params = [classId];
        if (startDate) { query += ` AND lp.plan_date >= ?`; params.push(startDate); }
        if (endDate) { query += ` AND lp.plan_date <= ?`; params.push(endDate); }
        const [plans] = await db.execute(`${query} ORDER BY lp.plan_date ASC, lp.id ASC`, params);
        if (plans.length === 0) return [];

        const [links] = await db.execute(
            `SELECT i.plan_id, i.item_type, i.item_id FROM class_lesson_plan_items i
             JOIN class_lesson_plans lp ON lp.id = i.plan_id
             WHERE lp.class_id = ? ORDER BY i.position ASC`, [classId]
        );
        const linkable = await this.getLinkableItems(classId);

        const withItems = plans.map((plan) => ({
            ...plan,
            items: links
                .filter((link) => link.plan_id === plan.id)
                .map((link) => {
                    const item = linkable[link.item_type]?.get(link.item_id);
                    return item ? { type: link.item_type, ...item } : null;
                })
                .filter((item) => item && (canManage || item.published))
        }));

        const term = (search || '').trim().toLowerCase();
        if (!term) return withItems;
        return withItems.filter((plan) =>
            plan.title.toLowerCase().includes(term) || plan.items.some((item) => item.title.toLowerCase().includes(term)));
    },

    async getById(planId) {
        const [rows] = await db.execute(`SELECT id, class_id, title FROM class_lesson_plans WHERE id = ?`, [planId]);
        return rows[0];
    },

    //Creates the plan (planId = null) or updates it, and replaces its item list, in one transaction.
    //items = [{ type, id }] in display order. Returns the plan's id.
    async save(planId, { classId, authorId, title, planDate, items }) {
        const connection = await db.getConnection();
        try {
            await connection.beginTransaction();

            let id = planId;
            if (id) {
                await connection.execute(`UPDATE class_lesson_plans SET title = ?, plan_date = ? WHERE id = ?`, [title, planDate, id]);
                await connection.execute(`DELETE FROM class_lesson_plan_items WHERE plan_id = ?`, [id]);
            } else {
                const [result] = await connection.execute(
                    `INSERT INTO class_lesson_plans (class_id, author_id, title, plan_date, created_at) VALUES (?, ?, ?, ?, ?)`,
                    [classId, authorId, title, planDate, new Date()]
                );
                id = result.insertId;
            }

            for (const [index, item] of items.entries()) {
                await connection.execute(
                    `INSERT INTO class_lesson_plan_items (plan_id, position, item_type, item_id) VALUES (?, ?, ?, ?)`,
                    [id, index + 1, item.type, item.id]
                );
            }

            await connection.commit();
            return id;

        } catch (error) {
            await connection.rollback();
            throw error;

        } finally {
            connection.release();
        }
    },

    async deletePlan(planId) {
        await db.execute(`DELETE FROM class_lesson_plans WHERE id = ?`, [planId]); //its links cascade
    }
};

export default LessonPlan;
