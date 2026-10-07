import ClassUser from '../models/ClassUser.js';
import { getClassAccess, sendError } from '../utils/ClassAccess.js';

//One page of the class's students: GET /api/classes/:id/users?name=&startDate=&endDate=&page=
export const getClassUsers = async (req, res, next) => {
    try {
        const access = await getClassAccess(req.params.id, req.user);
        if (access.error) return sendError(res, access.status, access.error);

        const { name, startDate, endDate, page } = req.query;
        const data = await ClassUser.getStudents(access.classroom.id, { name, startDate, endDate, page });

        res.status(200).json({ success: true, message: "Users retrieved successfully.", data, statusCode: 200 });

    } catch (error) {
        console.error("Fail to get the class users at the controller due to: " + error);
        next(error);
    }
};

//One student's profile and achievements in this class: GET /api/classes/:id/users/:userId
export const getClassUserProfile = async (req, res, next) => {
    try {
        const access = await getClassAccess(req.params.id, req.user);
        if (access.error) return sendError(res, access.status, access.error);

        const userId = Number(req.params.userId);
        const data = Number.isInteger(userId) ? await ClassUser.getProfile(access.classroom.id, userId) : null;
        if (!data) return sendError(res, 404, "Student not found in this class.");

        res.status(200).json({ success: true, message: "Profile retrieved successfully.", data, statusCode: 200 });

    } catch (error) {
        console.error("Fail to get the class user profile at the controller due to: " + error);
        next(error);
    }
};
