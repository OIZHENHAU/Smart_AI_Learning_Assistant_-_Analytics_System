import express from 'express';
import {
    getDashboard,
    getTopicList,
    getSubTopicAndHistoryDetails,
    startSession,
    endSession
} from '../controller/ProgressController.js';
import protect from '../middleware/Auth.js';

const router = express.Router();

router.use(protect);

router.get('/dashboard', getDashboard);
router.get('/session/start', startSession);
router.get('/session/:sessionId/end', endSession);
router.get('/topics', getTopicList);
router.get('/topics/detail', getSubTopicAndHistoryDetails);

export default router;