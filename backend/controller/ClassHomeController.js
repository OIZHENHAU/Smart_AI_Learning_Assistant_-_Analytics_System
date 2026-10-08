import ClassHome from '../models/ClassHome.js';
import { getClassAccess, sendError } from '../utils/ClassAccess.js';

//The class Home page for the caller: GET /api/classes/:id/home
//Staff get { isStaff: true, profile, stats, pending, activities }; a student gets progress instead of stats.
export const getClassHome = async (req, res, next) => {
    try {
        const access = await getClassAccess(req.params.id, req.user);
        if (access.error) return sendError(res, access.status, access.error);

        const classId = access.classroom.id;
        const profile = await ClassHome.getViewer(req.user.id);

        let home;
        if (access.canManage) {
            home = { isStaff: true, ...await ClassHome.getStaffHome(classId, req.user.id) };
        } else {
            const student = await ClassHome.getStudentHome(classId, req.user.id);
            if (!student) return sendError(res, 403, "You do not have access to this class.");
            home = { isStaff: false, ...student };
        }

        const data = { ...home, profile, activities: await ClassHome.getActivities(classId) };
        res.status(200).json({ success: true, message: "Home retrieved successfully.", data, statusCode: 200 });

    } catch (error) {
        console.error("Fail to get the class home at the controller due to: " + error);
        next(error);
    }
};
