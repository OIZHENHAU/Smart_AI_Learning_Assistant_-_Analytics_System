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

//filters = { name, startDate, endDate, page }. Returns data = { items, total, page, totalPages }.
const getUsers = (classId, filters = {}) =>
    request(() => axiosInstance.get(API_PATHS.CLASS.USERS(classId), { params: filters }), "get the class users");

const getProfile = (classId, userId) =>
    request(() => axiosInstance.get(API_PATHS.CLASS.USER_BY_ID(classId, userId)), "get the user profile");

const classUserService = { getUsers, getProfile };

export default classUserService;
