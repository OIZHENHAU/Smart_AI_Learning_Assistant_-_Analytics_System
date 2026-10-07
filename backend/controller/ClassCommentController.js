import ClassComment from '../models/ClassComment.js';
import { getClassAccess, sendError } from '../utils/ClassAccess.js';

//One page of the conversations the caller may see: GET /api/classes/:id/comments?search=&name=&startDate=&endDate=&page=
export const getClassComments = async (req, res, next) => {
    try {
        const access = await getClassAccess(req.params.id, req.user);
        if (access.error) return sendError(res, access.status, access.error);

        const { search, name, startDate, endDate, page } = req.query;
        const data = await ClassComment.getFeed(access.classroom.id, {
            viewerId: req.user.id, canManage: access.canManage, search, name, startDate, endDate, page
        });

        res.status(200).json({ success: true, message: "Comments retrieved successfully.", data, statusCode: 200 });

    } catch (error) {
        console.error("Fail to get the class comments at the controller due to: " + error);
        next(error);
    }
};
