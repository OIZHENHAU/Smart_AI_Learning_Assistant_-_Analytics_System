import Setting, { DAILY_GOAL } from '../models/Setting.js';
import { BADGE_TRACK_INFO } from '../models/Badge.js';
import { removeBadgeImages } from '../config/badgeImageUpload.js';

const FOCUS_KEYS = DAILY_GOAL.map((focus) => focus.key);
const METRIC_KEYS = BADGE_TRACK_INFO.map((metric) => metric.key);

const isPositiveInteger = (value) => Number.isInteger(value) && value >= 1;
const isFilled = (value) => typeof value === 'string' && value.trim().length > 0;

//Returns an error message, or null when the data is valid
export const validateSettings = (data, fileCount) => {
    if (!data || !Array.isArray(data.dailyGoals) || !Array.isArray(data.badges)) {
        return "The settings data is invalid.";
    }

    for (const goal of data.dailyGoals) {
        if (!isFilled(goal.description)) {
            return "Every daily goal needs a description.";
        }
        if (!FOCUS_KEYS.includes(goal.mainFocus)) {
            return `The daily goal "${goal.description}" tracks something the system does not know.`;
        }
        if (!isPositiveInteger(goal.numAchieve)) {
            return `The target number of "${goal.description}" must be a whole number of 1 or more.`;
        }
    }

    for (const badge of data.badges) {
        if (!isFilled(badge.title) || !isFilled(badge.description)) {
            return "Every badge needs a title and a description.";
        }
        if (!METRIC_KEYS.includes(badge.metric)) {
            return `The badge "${badge.title}" tracks something the system does not know.`;
        }
        if (!isPositiveInteger(badge.targetValue)) {
            return `The target number of "${badge.title}" must be a whole number of 1 or more.`;
        }

        if (badge.imageIndex != null) {
            if (!Number.isInteger(badge.imageIndex) || badge.imageIndex < 0 || badge.imageIndex >= fileCount) {
                return `The image of the badge "${badge.title}" is missing.`;
            }
        } else if (!badge.id) {
            return `Please upload an image for the badge "${badge.title}".`;
        }
    }

    return null;
};

//GET the daily goals and badges the admin has set up GET /api/settings
export const getSettings = async (req, res, next) => {
    try {
        const settings = await Setting.getInfo();

        res.status(200).json({
            success: true,
            data: {
                ...settings,
                focuses: DAILY_GOAL,
                metrics: BADGE_TRACK_INFO
            },
            statusCode: 200
        });

    } catch (error) {
        console.error("Fail to get the settings at the controller due to: " + error);
        next(error);
    }
};

//PUT save all the daily goals and badges, then copy them to every user PUT /api/settings
export const updateSettings = async (req, res, next) => {
    const files = req.files || [];
    const uploadedNames = files.map((file) => file.filename);

    try {
        let data = null;
        try {
            data = JSON.parse(req.body.data);
        } catch (parseError) {
            data = null;
        }

        const validationError = validateSettings(data, files.length);

        if (validationError) {
            await removeBadgeImages(uploadedNames);
            return res.status(400).json({
                success: false,
                error: validationError,
                statusCode: 400
            });
        }

        //const baseURL = `http://localhost:${process.env.PORT || 5528}`;
        const baseURL = '';

        const dailyGoals = data.dailyGoals.map((goal) => ({
            id: goal.id,
            description: goal.description.trim().slice(0, 255),
            mainFocus: goal.mainFocus,
            numAchieve: goal.numAchieve,
            goalIcon: 'star' //every daily goal uses the star icon
        }));

        const badges = data.badges.map((badge) => ({
            id: badge.id,
            title: badge.title.trim().slice(0, 255),
            description: badge.description.trim().slice(0, 255),
            metric: badge.metric,
            targetValue: badge.targetValue,
            newImagePath: badge.imageIndex != null ? `${baseURL}/uploads/badges/${files[badge.imageIndex].filename}` : null
        }));

        const unusedImages = await Setting.saveInfo({ dailyGoals, badges });
        await removeBadgeImages(unusedImages);

        const settings = await Setting.getInfo();

        res.status(200).json({
            success: true,
            data: settings,
            message: "The settings were updated successfully.",
            statusCode: 200
        });

    } catch (error) {
        await removeBadgeImages(uploadedNames);
        console.error("Fail to update the settings at the controller due to: " + error);
        next(error);
    }
};
