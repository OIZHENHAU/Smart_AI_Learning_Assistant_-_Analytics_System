import express from 'express';
import protect from "../middleware/Auth.js";
import upload from "../config/multer.js";
import {
    displayAchievementStatistic,
    displayAllBadges,
    displayAllDailyGoals,
    displayAllUnlockFeatures,
    postAllDailyGoals, 
    postAllAchievementBadges,
    postAllUnlockFeatures,
    redeemUnlockFeature,
    getHintFeature,
    getShieldFeature,
    updateDailyGoalProgress,
    displayNewUnlockedBadges,
    markBadgesAsNotified,
    claimDailyGoal
} from "../controller/AchievementController.js";

const router = express.Router();
router.use(protect);

//Display the achievement statistics
router.get('/achievement-page', displayAchievementStatistic);
//Display all the badges
router.get('/all-badges', displayAllBadges);
//Display all the unlock features
router.get('/all-unlock-features', displayAllUnlockFeatures);
//Display all the daily goals
router.get('/all-daily-goals', displayAllDailyGoals);
//Put all the daily goals when the user first create the account
router.post('/daily-goals', postAllDailyGoals);
//Create all the achievement badges (seed)
router.post('/create-badges', postAllAchievementBadges);
//CRreate all the unlock features
router.post('/create-unlock-features', postAllUnlockFeatures);
//Redeem features
router.post('/redeem-unlock-feature/:id', redeemUnlockFeature);
//Get the hint features
router.get('/get-hint-feature', getHintFeature);
//Get the shield features
router.get('/get-shield-feature', getShieldFeature);
//Update the daily goals progress of the user
router.post('/update-daily-goals', updateDailyGoalProgress);
//Dispaly the newly unlocked badges to the user
router.get('/new-badges', displayNewUnlockedBadges);
//Makr the badges once it shown to the user
router.post('/badges-notified', markBadgesAsNotified);
//Clim the reward point of a completed daily foal
router.post('/claim-daily-goal/:id', claimDailyGoal);

export default router;