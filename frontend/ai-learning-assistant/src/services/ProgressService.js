import axiosInstance from "../utils/axiosInstance";
import { API_PATHS } from "../utils/apiPath";
import axios from "axios";

const getProgressDashboard = async () => {
    try {
        const response = await axiosInstance.get(API_PATHS.PROGRESS.GET_DASHBOARD);
        return response.data;

    } catch (error) {
        console.error("Fail to fetch the progress dashboard at the frontend due to: " + error);
        throw error;
    }
};

const getStartSession = async () => {
    try {
        const response = await axiosInstance.get(API_PATHS.PROGRESS.GET_START_SESSION);
        return response.data;

    } catch (error) {
        console.error("Fail to get the start session at the frontend due to: " + error);
        throw error;
    }
};

const getEndSession = async (sessionId) => {
    try {
        const response = await axiosInstance.get(API_PATHS.PROGRESS.GET_END_SESSION(sessionId), { timeout: 5000 }); //5s, so logout never waits too long
        return response.data;

    } catch (error) {
        console.error("Fail to get the end session at the frontend due to: " + error);
        throw error;
    }
};

const getAllTopicList = async (filter = {}) => {
    try {
        const response = await axiosInstance.get(API_PATHS.PROGRESS.GET_TOPIC_LIST, { params: filter });
        return response.data;

    } catch (error) {
        console.error("Fail to get all the topic list at the service due to: " + error);
        throw error;
    }
};

const getSubTopicListAndHistoryDetails = async (topic) => {
    try {
        const response = await axiosInstance.get(API_PATHS.PROGRESS.GET_SUB_TOPIC_HISTORY_DETAILS, { params: { topic }});
        return response.data;

    } catch (error) {
        console.error("Fail to fetch the sub-topic and the quiz history at the service due to: " + error);
        throw error;
    }
};

const progressService = {
    getProgressDashboard,
    getStartSession,
    getEndSession,
    getAllTopicList,
    getSubTopicListAndHistoryDetails
};

export default progressService;