import express from 'express';
import protect, { requireRole } from '../middleware/Auth.js';
import {
    createClass,
    getAllClasses,
    getClassById,
    findClassByCode,
    getClassWorkspace,
    updateClass,
    deleteClass,
    joinClass,
    getClassMembers,
    approveClassMember,
    deactivateClassMember,
    removeClassMember
} from '../controller/ClassController.js';
import uploadAnnouncementImage from '../config/announcementImageUpload.js';
import {
    getAnnouncements,
    createAnnouncement,
    updateAnnouncement,
    deleteAnnouncement,
    uploadAnnouncementImage as saveAnnouncementImage,
    requireAnnouncementManager
} from '../controller/AnnouncementController.js';

import uploadClassDocument from '../config/classDocumentUpload.js';
import { requireClassManager } from '../utils/ClassAccess.js';
import {
    getClassDocuments,
    createClassDocument,
    getClassDocument,
    deleteClassDocument,
    getComments,
    createComment,
    updateComment,
    deleteComment
} from '../controller/ClassDocumentController.js';

import uploadBadgeImage from '../config/problemSetBadgeUpload.js';
import uploadProblemSetImage from '../config/problemSetImageUpload.js';
import uploadQuestionFileMiddleware from '../config/problemSetFileUpload.js';
import uploadAnswerFiles from '../config/problemSetAnswerUpload.js';
import {
    getProblemSets,
    createProblemSet,
    getProblemSetDetail,
    updateProblemSetTitle,
    deleteProblemSet,
    addQuestion,
    updateQuestion,
    deleteQuestion,
    createAchievementDraft,
    saveAchievement,
    removeAchievement,
    publishProblemSet,
    uploadQuestionImage,
    uploadQuestionFile,
    deleteQuestionFile
} from '../controller/ProblemSetController.js';
import { getAttemptView, submitAttempt, getAttemptResult, saveAttemptDraft, getStudentAttemptView } from '../controller/ProblemSetAttemptController.js';
import { getClassComments } from '../controller/ClassCommentController.js';
import { getClassUsers, getClassUserProfile } from '../controller/ClassUserController.js';
import { getClassHome } from '../controller/ClassHomeController.js';
import { getSubmissions, getSubmissionForGrading, gradeSubmission, saveGradingDraft } from '../controller/ProblemSetSubmissionController.js';
import { getMyAchievements, markAchievementSeen } from '../controller/ProblemSetAchievementController.js';
import { getClassLeaderboard } from '../controller/ClassLeaderboardController.js';
import { getClassLevels, saveClassSettings, generateClassCode } from '../controller/ClassSettingsController.js';
import uploadLevelBadges from '../config/classLevelBadgeUpload.js';
import { handleVideoUpload } from '../config/classVideoUpload.js';
import {
    getVideos, createVideo, getVideo, saveVideo, deleteVideo, markVideoWatched,
    getVideoComments, createVideoComment, updateVideoComment, deleteVideoComment
} from '../controller/ClassVideoController.js';
import {
    getLessonPlans, getLessonPlanOptions, createLessonPlan, updateLessonPlan, deleteLessonPlan
} from '../controller/LessonPlanController.js';
import {
    getQuestionComments,
    createQuestionComment,
    updateQuestionComment,
    deleteQuestionComment
} from '../controller/ProblemSetCommentController.js';

const router = express.Router();

const staffOnly = requireRole('lecturer', 'parents', 'admin');
const everyone = requireRole('student', 'lecturer', 'parents', 'admin');

router.use(protect);

//Students may list their own classes, look a class up by code and request to join it.
router.get('/', everyone, getAllClasses);
router.get('/code/:code', everyone, findClassByCode);
router.get('/:id/workspace', everyone, getClassWorkspace);
router.post('/:id/join', everyone, joinClass);

//Anyone in the class can read the announcements, only lecturer, parents and admin can publish, edit and delete.
router.get('/:id/announcements', everyone, getAnnouncements);
router.post('/:id/announcements', staffOnly, createAnnouncement);
router.post('/:id/announcements/images', staffOnly, requireAnnouncementManager, uploadAnnouncementImage.single('image'), saveAnnouncementImage);
router.put('/:id/announcements/:announcementId', staffOnly, updateAnnouncement);
router.delete('/:id/announcements/:announcementId', staffOnly, deleteAnnouncement);

//Anyone in the class can read the documents and comment, only lecturer, parents and admin can upload and delete documents.
router.get('/:id/documents', everyone, getClassDocuments);
router.post('/:id/documents', staffOnly, requireClassManager, uploadClassDocument.single('file'), createClassDocument);
router.get('/:id/documents/:documentId', everyone, getClassDocument);
router.delete('/:id/documents/:documentId', staffOnly, deleteClassDocument);

router.get('/:id/documents/:documentId/comments', everyone, getComments);
router.post('/:id/documents/:documentId/comments', everyone, createComment);
router.put('/:id/documents/:documentId/comments/:commentId', everyone, updateComment);
router.delete('/:id/documents/:documentId/comments/:commentId', everyone, deleteComment);

//Anyone in the class can read the published problem sets, only lecturer, parents and admin can build and publish them.
router.get('/:id/problem-sets', everyone, getProblemSets);
router.post('/:id/problem-sets', staffOnly, createProblemSet);
router.get('/:id/problem-sets/:setId', everyone, getProblemSetDetail);
router.put('/:id/problem-sets/:setId', staffOnly, updateProblemSetTitle);
router.delete('/:id/problem-sets/:setId', staffOnly, deleteProblemSet);
router.put('/:id/problem-sets/:setId/publish', staffOnly, publishProblemSet);

router.post('/:id/problem-sets/:setId/questions', staffOnly, addQuestion);
router.put('/:id/problem-sets/:setId/questions/:questionId', staffOnly, updateQuestion);
router.delete('/:id/problem-sets/:setId/questions/:questionId', staffOnly, deleteQuestion);

//Attachments for an open-ended question; class access is checked by requireClassManager before multer runs.
router.post('/:id/problem-sets/:setId/questions/:questionId/files', staffOnly, requireClassManager, uploadQuestionFileMiddleware.single('file'), uploadQuestionFile);
router.delete('/:id/problem-sets/:setId/questions/:questionId/files/:fileId', staffOnly, deleteQuestionFile);

router.post('/:id/problem-sets/:setId/achievement', staffOnly, createAchievementDraft);
router.put('/:id/problem-sets/:setId/achievement', staffOnly, uploadBadgeImage.single('badgeImage'), saveAchievement);
router.delete('/:id/problem-sets/:setId/achievement', staffOnly, removeAchievement);

router.post('/:id/problem-sets/:setId/images', staffOnly, requireClassManager, uploadProblemSetImage.single('image'), uploadQuestionImage);

//Attempting a problem set is for students only; the checks live in loadPublishedSet inside the controller.
router.get('/:id/problem-sets/:setId/attempt', everyone, getAttemptView);
router.post('/:id/problem-sets/:setId/attempt', everyone, uploadAnswerFiles.any(), submitAttempt);
router.put('/:id/problem-sets/:setId/attempt/draft', everyone, uploadAnswerFiles.any(), saveAttemptDraft);
router.get('/:id/problem-sets/:setId/students/:studentId/attempt', staffOnly, getStudentAttemptView);

//Every comment in the class the caller may see (problem sets, videos and documents)
router.get('/:id/comments', everyone, getClassComments);

//Home page: the caller's own card, what is waiting for them and the class's latest activity
router.get('/:id/home', everyone, getClassHome);

//Users page: everyone in the class can see the students and open a student's achievements
router.get('/:id/users', everyone, getClassUsers);
router.get('/:id/users/:userId', everyone, getClassUserProfile);

//Everyone can list submissions and open one (a student only their own, once graded); only lecturer, parents and admin can grade.
router.get('/:id/submissions', everyone, getSubmissions);
router.get('/:id/submissions/:attemptId', everyone, getSubmissionForGrading);
router.put('/:id/submissions/:attemptId/grade', staffOnly, gradeSubmission);
router.put('/:id/submissions/:attemptId/draft', staffOnly, saveGradingDraft);

//A student's own earned problem set achievements (and closing the "new achievement" popup).
router.get('/:id/my-achievements', everyone, getMyAchievements);
router.put('/:id/my-achievements/:setId/seen', everyone, markAchievementSeen);

//The class leaderboard: approved students ranked by their class points (graded problem set scores).
router.get('/:id/leaderboard', everyone, getClassLeaderboard);

//Settings page: the class's levels (anyone in the class can read them), a fresh unused class code, and saving it all.
router.get('/:id/levels', everyone, getClassLevels);
router.post('/:id/class-code', staffOnly, generateClassCode);
router.put('/:id/settings', staffOnly, uploadLevelBadges.any(), saveClassSettings);

//Anyone in the class can watch the published videos and comment; only lecturer, parents and admin can create, edit and delete.
//Class access is checked by requireClassManager before multer accepts the upload.
router.get('/:id/videos', everyone, getVideos);
router.post('/:id/videos', staffOnly, createVideo);
router.get('/:id/videos/:videoId', everyone, getVideo);
router.put('/:id/videos/:videoId', staffOnly, requireClassManager, handleVideoUpload, saveVideo);
router.delete('/:id/videos/:videoId', staffOnly, deleteVideo);
router.post('/:id/videos/:videoId/watched', everyone, markVideoWatched);

router.get('/:id/videos/:videoId/comments', everyone, getVideoComments);
router.post('/:id/videos/:videoId/comments', everyone, createVideoComment);
router.put('/:id/videos/:videoId/comments/:commentId', everyone, updateVideoComment);
router.delete('/:id/videos/:videoId/comments/:commentId', everyone, deleteVideoComment);

//Lesson plans (folders linking to the class's videos, problem sets and documents)
router.get('/:id/lesson-plans', everyone, getLessonPlans);
router.get('/:id/lesson-plans/options', staffOnly, getLessonPlanOptions);
router.post('/:id/lesson-plans', staffOnly, createLessonPlan);
router.put('/:id/lesson-plans/:planId', staffOnly, updateLessonPlan);
router.delete('/:id/lesson-plans/:planId', staffOnly, deleteLessonPlan);
router.get('/:id/problem-sets/:setId/attempt/result', everyone, getAttemptResult);

//Private lecturer–student conversations on each question; the controller decides who can see which.
router.get('/:id/problem-sets/:setId/questions/:questionId/comments', everyone, getQuestionComments);
router.post('/:id/problem-sets/:setId/questions/:questionId/comments', everyone, createQuestionComment);
router.put('/:id/problem-sets/:setId/questions/:questionId/comments/:commentId', everyone, updateQuestionComment);
router.delete('/:id/problem-sets/:setId/questions/:questionId/comments/:commentId', everyone, deleteQuestionComment);

//Creating and managing classes is for lecturer, parents and admin only.
router.post('/', staffOnly, createClass);
router.get('/:id', staffOnly, getClassById);
router.put('/:id', staffOnly, updateClass);
router.delete('/:id', staffOnly, deleteClass);

//Permission page: the class owner (or an admin) manages who joined, the same way User Management does for accounts.
router.get('/:id/members', staffOnly, getClassMembers);
router.put('/:id/members/:userId/approve', staffOnly, approveClassMember);
router.put('/:id/members/:userId/deactivate', staffOnly, deactivateClassMember);
router.delete('/:id/members/:userId', staffOnly, removeClassMember);

export default router;
