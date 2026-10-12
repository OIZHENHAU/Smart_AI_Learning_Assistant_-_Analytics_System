import express from 'express';
import protect, { requireRole } from '../middleware/Auth.js';
import uploadBadgeImages from '../config/badgeImageUpload.js';
import { getSettings, updateSettings } from '../controller/SettingController.js';

const router = express.Router();

//Only admin can read or change the settings
router.use(protect, requireRole('admin'));

router.get('/', getSettings);
router.put('/', uploadBadgeImages.array('badgeImages', 50), updateSettings);

export default router;
