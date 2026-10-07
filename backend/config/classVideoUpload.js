import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import fsPromises from 'fs/promises';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadDirectory = path.join(__dirname, '../uploads/class-videos');

if (!fs.existsSync(uploadDirectory)) {
    fs.mkdirSync(uploadDirectory, { recursive: true });
}

//Only names our upload creates (e.g. 1789012345678-482913.mp4), so nothing else can ever be deleted.
const STORED_NAME = /^\d+-\d+\.mp4$/;

export const removeVideoFile = async (fileName) => {
    if (!fileName || !STORED_NAME.test(fileName)) return;
    try {
        await fsPromises.unlink(path.join(uploadDirectory, fileName));
    } catch (error) {
        if (error.code !== 'ENOENT') console.error(`Fail to delete the video file ${fileName} due to: ` + error);
    }
};

export const removeVideoFiles = (fileNames) => Promise.all(fileNames.map(removeVideoFile));

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDirectory),
    filename: (req, file, cb) => {
        //multer reads the original name as latin1; turn it back into UTF-8 so non-English names display correctly.
        file.originalname = Buffer.from(file.originalname, 'latin1').toString('utf8');
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e6);
        cb(null, `${uniqueSuffix}.mp4`);
    }
});

//MP4 only, checked by both the extension and the type the browser reports.
const uploadClassVideo = multer({
    storage,
    fileFilter: (req, file, cb) => {
        const isMp4 = path.extname(file.originalname).toLowerCase() === '.mp4' && file.mimetype === 'video/mp4';
        if (isMp4) cb(null, true);
        else cb(new Error("Only MP4 videos are allowed!"), false);
    },
    limits: { fileSize: 500 * 1024 * 1024 } //500MB
});

//Runs the upload and answers a rejected file (not an MP4, or too large) with a clear 400 instead of a server error.
export const handleVideoUpload = (req, res, next) => {
    uploadClassVideo.single('video')(req, res, (error) => {
        if (!error) return next();
        const message = error.code === 'LIMIT_FILE_SIZE' ? "The video must be 500MB or smaller." : error.message;
        res.status(400).json({ success: false, error: message, statusCode: 400 });
    });
};

export default uploadClassVideo;
