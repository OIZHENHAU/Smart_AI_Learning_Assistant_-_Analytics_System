import axiosInstance from '../utils/axiosInstance';
import { API_PATHS } from '../utils/apiPath';

const getSettings = async () => {
    try {
        const response = await axiosInstance.get(API_PATHS.SETTINGS.GAMIFICATION);
        return response.data;

    } catch (error) {
        console.error("Fail to get the settings at the frontend due to: " + error);
        throw error.response?.data || { message: "An unknown error occurred." };
    }
};

//Sends everything in one request: the lists as JSON, plus the new badge images.
//imageIndex tells the backend which uploaded file belongs to which badge.
const updateSettings = async ({ dailyGoals, badges }) => {
    try {
        const form = new FormData();
        const files = [];

        const data = {
            dailyGoals: dailyGoals.map((goal) => ({
                id: goal.id,
                description: goal.description,
                mainFocus: goal.mainFocus,
                numAchieve: goal.numAchieve,
                goalIcon: goal.goalIcon
            })),
            badges: badges.map((badge) => {
                let imageIndex = null;

                if (badge.imageFile) {
                    imageIndex = files.length;
                    files.push(badge.imageFile);
                }

                return {
                    id: badge.id,
                    title: badge.title,
                    description: badge.description,
                    metric: badge.metric,
                    targetValue: badge.targetValue,
                    imageIndex
                };
            })
        };

        form.append('data', JSON.stringify(data));
        files.forEach((file) => form.append('badgeImages', file));

        const response = await axiosInstance.put(API_PATHS.SETTINGS.GAMIFICATION, form, { headers: { 'Content-Type': 'multipart/form-data' } });
        return response.data;

    } catch (error) {
        console.error("Fail to update the settings at the frontend due to: " + error);
        throw error.response?.data || { message: "An unknown error occurred." };
    }
};

const settingService = { getSettings, updateSettings };

export default settingService;
