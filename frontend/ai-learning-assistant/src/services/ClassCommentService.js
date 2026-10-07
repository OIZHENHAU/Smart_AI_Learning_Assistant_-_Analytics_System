import axiosInstance from "../utils/axiosInstance";
import { API_PATHS } from "../utils/apiPath";

//filters = { search, name, startDate, endDate, page }. Returns data = { items, total, page, totalPages }.
const getComments = async (classId, filters = {}) => {
    try {
        const response = await axiosInstance.get(API_PATHS.CLASS.COMMENTS(classId), { params: filters });
        return response.data;

    } catch (error) {
        console.error("Fail to get the class comments at the service due to: " + error);
        throw error.response?.data || error;
    }
};

const classCommentService = { getComments };

export default classCommentService;
