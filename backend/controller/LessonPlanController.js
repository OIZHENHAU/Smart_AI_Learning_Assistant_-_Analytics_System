import LessonPlan from '../models/LessonPlan.js';
import { getClassAccess, sendError } from '../utils/ClassAccess.js';

const MAX_ITEMS = 50;

//Class managers only, and the plan must belong to this class.
const loadManagedPlan = async (req) => {
    const access = await getClassAccess(req.params.id, req.user);
    if (access.error) return access;
    if (!access.canManage) return { status: 403, error: "Only lecturer, parents or admin can change lesson plans." };

    const plan = await LessonPlan.getById(req.params.planId);
    if (!plan || plan.class_id !== access.classroom.id) return { status: 404, error: "Lesson plan not found." };

    return { ...access, plan };
};

//Validates a plan's title, date and items. Every item must be a video, problem set or document of THIS class.
const readPlanBody = async (body, classId) => {
    const title = (body.title || '').trim();
    if (!title || title.length > 255) return { error: "Title is required and must be at most 255 characters." };

    const planDate = String(body.planDate || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(planDate) || Number.isNaN(new Date(planDate).getTime())) {
        return { error: "Please choose a valid date." };
    }

    const raw = Array.isArray(body.items) ? body.items : [];
    if (raw.length > MAX_ITEMS) return { error: `A lesson plan can have at most ${MAX_ITEMS} items.` };

    const linkable = await LessonPlan.getLinkableItems(classId);
    const seen = new Set();
    const items = [];
    for (const entry of raw) {
        const type = entry?.type;
        const id = Number(entry?.id);
        if (!LessonPlan.ITEM_TYPES.includes(type) || !linkable[type].has(id)) {
            return { error: "One of the items no longer exists in this class. Remove it and try again." };
        }
        if (seen.has(`${type}-${id}`)) continue; //the same item only once
        seen.add(`${type}-${id}`);
        items.push({ type, id });
    }

    return { title, planDate, items };
};

//The class's lesson plans: GET /api/classes/:id/lesson-plans?search=&startDate=&endDate=
export const getLessonPlans = async (req, res, next) => {
    try {
        const access = await getClassAccess(req.params.id, req.user);
        if (access.error) return sendError(res, access.status, access.error);

        const { search, startDate, endDate } = req.query;
        const data = await LessonPlan.getPlans(access.classroom.id, { canManage: access.canManage, search, startDate, endDate });

        res.status(200).json({ success: true, message: "Lesson plans retrieved successfully.", data, statusCode: 200 });

    } catch (error) {
        console.error("Fail to get the lesson plans at the controller due to: " + error);
        next(error);
    }
};

//What can be added to a plan (the class's published videos, problem sets and documents): GET /api/classes/:id/lesson-plans/options
export const getLessonPlanOptions = async (req, res, next) => {
    try {
        const access = await getClassAccess(req.params.id, req.user);
        if (access.error) return sendError(res, access.status, access.error);
        if (!access.canManage) return sendError(res, 403, "Only lecturer, parents or admin can change lesson plans.");

        const linkable = await LessonPlan.getLinkableItems(access.classroom.id);
        //drafts can't be picked: only published content is offered
        const data = Object.fromEntries(LessonPlan.ITEM_TYPES.map((type) => [type, [...linkable[type].values()].filter((item) => item.published)]));

        res.status(200).json({ success: true, message: "Options retrieved successfully.", data, statusCode: 200 });

    } catch (error) {
        console.error("Fail to get the lesson plan options at the controller due to: " + error);
        next(error);
    }
};

//Create a lesson plan: POST /api/classes/:id/lesson-plans  body: { title, planDate, items: [{ type, id }] }
export const createLessonPlan = async (req, res, next) => {
    try {
        const access = await getClassAccess(req.params.id, req.user);
        if (access.error) return sendError(res, access.status, access.error);
        if (!access.canManage) return sendError(res, 403, "Only lecturer, parents or admin can create lesson plans.");

        const body = await readPlanBody(req.body, access.classroom.id);
        if (body.error) return sendError(res, 400, body.error);

        const id = await LessonPlan.save(null, { classId: access.classroom.id, authorId: req.user.id, ...body });
        res.status(201).json({ success: true, message: "Lesson plan created successfully.", data: { id }, statusCode: 201 });

    } catch (error) {
        console.error("Fail to create the lesson plan at the controller due to: " + error);
        next(error);
    }
};

//Update a lesson plan: PUT /api/classes/:id/lesson-plans/:planId
export const updateLessonPlan = async (req, res, next) => {
    try {
        const result = await loadManagedPlan(req);
        if (result.error) return sendError(res, result.status, result.error);

        const body = await readPlanBody(req.body, result.classroom.id);
        if (body.error) return sendError(res, 400, body.error);

        await LessonPlan.save(result.plan.id, body);
        res.status(200).json({ success: true, message: "Lesson plan updated successfully.", statusCode: 200 });

    } catch (error) {
        console.error("Fail to update the lesson plan at the controller due to: " + error);
        next(error);
    }
};

//Delete a lesson plan (only the folder; the videos, problem sets and documents stay): DELETE /api/classes/:id/lesson-plans/:planId
export const deleteLessonPlan = async (req, res, next) => {
    try {
        const result = await loadManagedPlan(req);
        if (result.error) return sendError(res, result.status, result.error);

        await LessonPlan.deletePlan(result.plan.id);
        res.status(200).json({ success: true, message: "Lesson plan deleted successfully.", statusCode: 200 });

    } catch (error) {
        console.error("Fail to delete the lesson plan at the controller due to: " + error);
        next(error);
    }
};
