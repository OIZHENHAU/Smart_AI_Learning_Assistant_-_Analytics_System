import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import fsPromises from 'fs/promises';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadDirectory = path.join(__dirname, '../uploads/badges');

if (!fs.existsSync(uploadDirectory)) {
    fs.mkdirSync(uploadDirectory, { recursive: true });
}

const STORED_NAME = /^\d+-\d+\.(jpe?g|png)$/;

export const removeBadgeImages = async (pathsOrNames) => {
    for (const value of pathsOrNames) {
        const fileName = path.basename(value || '');
        if (!STORED_NAME.test(fileName)) continue;
        try {
            await fsPromises.unlink(path.join(uploadDirectory, fileName));
        } catch (error) {
            if (error.code !== 'ENOENT') {
                console.error(`Fail to delete the badge image ${fileName} due to: ` + error);
            }
        }
    }
};

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDirectory),
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e6);
        cb(null, `${uniqueSuffix}${path.extname(file.originalname).toLowerCase()}`);
    }
});

const allowedUploadImageType = ['image/jpeg', 'image/png'];

const uploadBadgeImages = multer({
    storage,
    fileFilter: (req, file, cb) => {
        if (allowedUploadImageType.includes(file.mimetype)) {
            cb(null, true);

        } else {
            cb(new Error("Only JPG or PNG images are allowed."), false);
        }
    },
    limits: { fileSize: 5 * 1024 * 1024, files: 50 }
});

export default uploadBadgeImages;