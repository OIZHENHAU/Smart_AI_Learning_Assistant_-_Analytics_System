import axiosInstance from "../utils/axiosInstance";
import { API_PATHS } from "../utils/apiPath";

const request = async (call, action) => {
    try {
        const response = await call();
        return response.data;

    } catch (error) {
        console.error(`Fail to ${action} at the service due to: ` + error);
        throw error.response?.data || error;
    }
};

const P = API_PATHS.CLASS;

//filters = { search, startDate, endDate }
const getLessonPlans = (classId, filters = {}) =>
    request(() => axiosInstance.get(P.LESSON_PLANS(classId), { params: filters }), "get the lesson plans");

//{ video: [...], problem_set: [...], document: [...] } — what a plan can link to.
const getOptions = (classId) =>
    request(() => axiosInstance.get(P.LESSON_PLAN_OPTIONS(classId)), "get the lesson plan options");

//payload = { title, planDate, items: [{ type, id }] }
const createLessonPlan = (classId, payload) =>
    request(() => axiosInstance.post(P.LESSON_PLANS(classId), payload), "create the lesson plan");

const updateLessonPlan = (classId, planId, payload) =>
    request(() => axiosInstance.put(P.LESSON_PLAN_BY_ID(classId, planId), payload), "update the lesson plan");

const deleteLessonPlan = (classId, planId) =>
    request(() => axiosInstance.delete(P.LESSON_PLAN_BY_ID(classId, planId)), "delete the lesson plan");

const lessonPlanService = { getLessonPlans, getOptions, createLessonPlan, updateLessonPlan, deleteLessonPlan };

export default lessonPlanService;
