import express from 'express';
import {body} from 'express-validator';
import protect, { requireRole } from '../middleware/Auth.js'
import {
    register,
    login,
    viewProfile,
    updateProfile,
    changePassword,
    deleteAccount,
    getAllUsersForAdmin,
    approveUserAccount,
    deactivateUserAccount,
    adminDeleteUser,
    forgotPassword,
    resetPassword
} from "../controller/AuthController.js";
import validate from '../middleware/Validate.js';

const router = express.Router();

const registerValidationCheck = [
    body('username').trim().isLength({min: 3}).withMessage('The username must have at least 3 characters.'),
    body('email').isEmail().normalizeEmail().withMessage('Please enter a valid email.'),
    body('password').isLength({min: 6}).withMessage("The password must have at least 6 characters.")

];

const loginValidationCheck = [
    body('email').isEmail().normalizeEmail().withMessage("Please enter a valid email."),
    body('password').notEmpty().withMessage("Password cannot be left empty.")
];

router.post("/register", registerValidationCheck, validate, register);
router.post("/login", loginValidationCheck, validate, login);

router.get('/profile', protect, viewProfile);
router.put('/profile', protect, updateProfile);
router.post('/change-password', protect, changePassword);
router.delete('/delete-account', protect, deleteAccount);

router.get('/admin/users', protect, requireRole('admin'), getAllUsersForAdmin);
router.post('/admin/users/:id/approve', protect, requireRole('admin'), approveUserAccount);
router.post('/admin/users/:id/deactivate', protect, requireRole('admin'), deactivateUserAccount);
router.delete('/admin/users/:id', protect, requireRole('admin'), adminDeleteUser);

router.post("/forgot-password", body('email').isEmail().normalizeEmail().withMessage('Please enter a valid email.'), validate, 
                                                                                                                    forgotPassword);
router.post("/reset-password/:token", resetPassword);

export default router;
