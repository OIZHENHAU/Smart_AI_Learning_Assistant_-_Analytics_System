import axiosInstance from "../utils/axiosInstance";
import { API_PATHS } from "../utils/apiPath";

const request = async (call, action) => {
    try {
        const response = await call();
        return response.data;

    } catch (error) {
        console.error(`Fail to ${action} at the service due to: ` + error);
        throw error.response?.data || error;
    }
};

const P = API_PATHS.CLASS;

const getVideos = (classId, filters = {}) =>
    request(() => axiosInstance.get(P.VIDEOS(classId), { params: filters }), "get the videos");

const createVideo = (classId) =>
    request(() => axiosInstance.post(P.VIDEOS(classId)), "create the video");

const getVideo = (classId, videoId) =>
    request(() => axiosInstance.get(P.VIDEO_BY_ID(classId, videoId)), "get the video");

//file is optional (keeps the stored video). publish = true publishes a draft; false saves it as it is
//(a draft stays a draft, a published video stays published). onProgress(percent) follows the upload.
const saveVideo = (classId, videoId, { title, file, publish }, onProgress) => {
    const formData = new FormData();
    formData.append('title', title);
    formData.append('publish', publish ? 'true' : 'false');
    if (file) formData.append('video', file);

    return request(() => axiosInstance.put(P.VIDEO_BY_ID(classId, videoId), formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 0, //videos are large, so don't let the default timeout cut the upload off
        onUploadProgress: (e) => { if (e.total && onProgress) onProgress(Math.round((e.loaded / e.total) * 100)); }
    }), "save the video");
};

const deleteVideo = (classId, videoId) =>
    request(() => axiosInstance.delete(P.VIDEO_BY_ID(classId, videoId)), "delete the video");

const markWatched = (classId, videoId) =>
    request(() => axiosInstance.post(P.VIDEO_WATCHED(classId, videoId)), "mark the video as watched");

const getComments = (classId, videoId) =>
    request(() => axiosInstance.get(P.VIDEO_COMMENTS(classId, videoId)), "get the comments");

//studentId = reply privately to that student (staff only).
const createComment = (classId, videoId, content, studentId = null) =>
    request(() => axiosInstance.post(P.VIDEO_COMMENTS(classId, videoId), { content, studentId }), "post the comment");

const updateComment = (classId, videoId, commentId, content) =>
    request(() => axiosInstance.put(P.VIDEO_COMMENT_BY_ID(classId, videoId, commentId), { content }), "update the comment");

const deleteComment = (classId, videoId, commentId) =>
    request(() => axiosInstance.delete(P.VIDEO_COMMENT_BY_ID(classId, videoId, commentId)), "delete the comment");

const classVideoService = {
    getVideos, createVideo, getVideo, saveVideo, deleteVideo, markWatched,
    getComments, createComment, updateComment, deleteComment
};

export default classVideoService;
