import sanitizeHTML from 'sanitize-html';
import ClassVideo from '../models/ClassVideo.js';
import { removeVideoFile } from '../config/classVideoUpload.js';
import { getClassAccess, sendError, COMMENT_CLEAN_OPTIONS } from '../utils/ClassAccess.js';

//Same text without any tags, so an empty <p></p> does not count as a comment.
const toPlainText = (html) =>
    sanitizeHTML(html.replace(/<\/(p|li|h[1-3]|blockquote)>/gi, ' '), { allowedTags: [], allowedAttributes: {} }).trim();

//Loads the video and checks it belongs to this class; staff always see it, students only when published.
const loadVideo = async (req) => {
    const access = await getClassAccess(req.params.id, req.user);
    if (access.error) return access;

    const video = await ClassVideo.getById(req.params.videoId);
    if (!video || video.class_id !== access.classroom.id) return { status: 404, error: "Video not found." };
    if (video.status !== 'published' && !access.canManage) return { status: 404, error: "Video not found." };

    return { ...access, video };
};

//Same check as loadVideo, plus the comment must be on that video and visible to the caller.
const loadComment = async (req) => {
    const result = await loadVideo(req);
    if (result.error) return result;

    const comment = await ClassVideo.getCommentById(req.params.commentId);
    const visible = comment && comment.video_id === result.video.id
        && (result.canManage || comment.visibility === 'everyone' || comment.student_id === req.user.id);
    if (!visible) return { status: 404, error: "Comment not found." };

    return { ...result, comment };
};

const readContent = (body) => {
    const content = sanitizeHTML(body.content || '', COMMENT_CLEAN_OPTIONS);
    if (!toPlainText(content)) return { error: "Please write your comment." };
    if (content.length > 20000) return { error: "Your comment is too long." };
    return { content };
};

//The class's videos: GET /api/classes/:id/videos?title=&startDate=&endDate=
export const getVideos = async (req, res, next) => {
    try {
        const access = await getClassAccess(req.params.id, req.user);
        if (access.error) return sendError(res, access.status, access.error);

        const { title, startDate, endDate } = req.query;
        const data = await ClassVideo.getAllForClass(access.classroom.id, {
            includeDrafts: access.canManage, title, startDate, endDate, viewerId: req.user.id
        });

        res.status(200).json({ success: true, message: "Videos retrieved successfully.", data, statusCode: 200 });

    } catch (error) {
        console.error("Fail to get the videos at the controller due to: " + error);
        next(error);
    }
};

//Create a draft immediately, so "Create Video" can open its page: POST /api/classes/:id/videos
export const createVideo = async (req, res, next) => {
    try {
        const access = await getClassAccess(req.params.id, req.user);
        if (access.error) return sendError(res, access.status, access.error);
        if (!access.canManage) return sendError(res, 403, "Only lecturer, parents or admin can create videos.");

        const id = await ClassVideo.createDraft({ classId: access.classroom.id, authorId: req.user.id, title: 'Untitled Video' });
        res.status(201).json({ success: true, message: "Video created successfully.", data: { id }, statusCode: 201 });

    } catch (error) {
        console.error("Fail to create the video at the controller due to: " + error);
        next(error);
    }
};

//One video: GET /api/classes/:id/videos/:videoId
export const getVideo = async (req, res, next) => {
    try {
        const result = await loadVideo(req);
        if (result.error) return sendError(res, result.status, result.error);

        res.status(200).json({
            success: true,
            message: "Video retrieved successfully.",
            data: { ...result.video, canManage: result.canManage },
            statusCode: 200
        });

    } catch (error) {
        console.error("Fail to get the video at the controller due to: " + error);
        next(error);
    }
};

//Save a draft, publish, or update a video: PUT /api/classes/:id/videos/:videoId
//multipart: title, publish ("true" to publish a draft), and the MP4 in field "video" (optional when one is already stored).
//Without publish, a draft stays a draft (Save as Draft) and a published video stays published (Update).
export const saveVideo = async (req, res, next) => {
    const discardUpload = async () => { if (req.file) await removeVideoFile(req.file.filename); };

    try {
        const result = await loadVideo(req);
        if (result.error || !result.canManage) {
            await discardUpload();
            return sendError(res, result.status || 403, result.error || "You cannot edit this video.");
        }

        const title = (req.body.title || '').trim();
        if (!title || title.length > 255) {
            await discardUpload();
            return sendError(res, 400, "Title is required and must be at most 255 characters.");
        }

        //A draft may be saved without a video, but a published video always has one.
        const publish = req.body.publish === 'true';
        const willBePublished = publish || result.video.status === 'published';
        if (willBePublished && !req.file && !result.video.file_name) {
            return sendError(res, 400, "Please upload a video before publishing.");
        }

        const file = req.file
            ? { fileName: req.file.filename, originalName: req.file.originalname, fileSize: req.file.size }
            : null;
        await ClassVideo.save(result.video.id, { title, file, publish });
        if (file && result.video.file_name) await removeVideoFile(result.video.file_name); //the replaced video

        const message = publish ? "Video published successfully."
            : result.video.status === 'published' ? "Video updated successfully." : "Saved as draft.";

        res.status(200).json({
            success: true,
            message,
            data: { ...(await ClassVideo.getById(result.video.id)), canManage: true },
            statusCode: 200
        });

    } catch (error) {
        await discardUpload();
        console.error("Fail to save the video at the controller due to: " + error);
        next(error);
    }
};

//Delete a video, its file and its comments: DELETE /api/classes/:id/videos/:videoId
export const deleteVideo = async (req, res, next) => {
    try {
        const result = await loadVideo(req);
        if (result.error) return sendError(res, result.status, result.error);
        if (!result.canManage) return sendError(res, 403, "You cannot delete this video.");

        await ClassVideo.deleteVideo(result.video.id);
        await removeVideoFile(result.video.file_name);

        res.status(200).json({ success: true, message: "Video deleted successfully.", statusCode: 200 });

    } catch (error) {
        console.error("Fail to delete the video at the controller due to: " + error);
        next(error);
    }
};

//The viewer started playing the video (Watch -> Rewatch): POST /api/classes/:id/videos/:videoId/watched
export const markVideoWatched = async (req, res, next) => {
    try {
        const result = await loadVideo(req);
        if (result.error) return sendError(res, result.status, result.error);

        await ClassVideo.markWatched(result.video.id, req.user.id);
        res.status(200).json({ success: true, message: "Marked as watched.", statusCode: 200 });

    } catch (error) {
        console.error("Fail to mark the video as watched at the controller due to: " + error);
        next(error);
    }
};

//Comments the caller may see: GET /api/classes/:id/videos/:videoId/comments
export const getVideoComments = async (req, res, next) => {
    try {
        const result = await loadVideo(req);
        if (result.error) return sendError(res, result.status, result.error);

        const data = await ClassVideo.getComments(result.video.id, { viewerId: req.user.id, canManage: result.canManage });
        res.status(200).json({ success: true, message: "Comments retrieved successfully.", data, statusCode: 200 });

    } catch (error) {
        console.error("Fail to get the video comments at the controller due to: " + error);
        next(error);
    }
};

//Post a comment: POST /api/classes/:id/videos/:videoId/comments
//body: { content, studentId? }. A student's comment is private to them and the lecturers.
export const createVideoComment = async (req, res, next) => {
    try {
        const result = await loadVideo(req);
        if (result.error) return sendError(res, result.status, result.error);

        const body = readContent(req.body);
        if (body.error) return sendError(res, 400, body.error);

        //Staff post to everyone, or privately to one student when studentId is given (only into a conversation
        //that student already started).
        let studentId = null;
        if (!result.canManage) {
            studentId = req.user.id;
        } else if (req.body.studentId) {
            studentId = Number(req.body.studentId);
            if (!Number.isInteger(studentId) || !(await ClassVideo.hasConversation(result.video.id, studentId))) {
                return sendError(res, 404, "That student has no conversation on this video.");
            }
        }

        const id = await ClassVideo.createComment({
            videoId: result.video.id, authorId: req.user.id, studentId, content: body.content,
            visibility: studentId ? 'private' : 'everyone'
        });

        res.status(201).json({ success: true, message: "Comment posted successfully.", data: { id }, statusCode: 201 });

    } catch (error) {
        console.error("Fail to post the video comment at the controller due to: " + error);
        next(error);
    }
};

//Edit a comment (its author only): PUT /api/classes/:id/videos/:videoId/comments/:commentId
export const updateVideoComment = async (req, res, next) => {
    try {
        const result = await loadComment(req);
        if (result.error) return sendError(res, result.status, result.error);
        if (result.comment.author_id !== req.user.id) return sendError(res, 403, "You can only edit your own comment.");

        const body = readContent(req.body);
        if (body.error) return sendError(res, 400, body.error);

        await ClassVideo.updateComment(result.comment.id, body.content);
        res.status(200).json({ success: true, message: "Comment updated successfully.", statusCode: 200 });

    } catch (error) {
        console.error("Fail to update the video comment at the controller due to: " + error);
        next(error);
    }
};

//Delete a comment (its author, or lecturer/parents/admin): DELETE /api/classes/:id/videos/:videoId/comments/:commentId
export const deleteVideoComment = async (req, res, next) => {
    try {
        const result = await loadComment(req);
        if (result.error) return sendError(res, result.status, result.error);
        if (result.comment.author_id !== req.user.id && !result.canManage) {
            return sendError(res, 403, "You cannot delete this comment.");
        }

        await ClassVideo.deleteComment(result.comment.id);
        res.status(200).json({ success: true, message: "Comment deleted successfully.", statusCode: 200 });

    } catch (error) {
        console.error("Fail to delete the video comment at the controller due to: " + error);
        next(error);
    }
};
