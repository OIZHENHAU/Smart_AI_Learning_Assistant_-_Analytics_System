import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import fsPromises from 'fs/promises';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadDirectory = path.join(__dirname, '../uploads/profile-images');

if (!fs.existsSync(uploadDirectory)) {
    fs.mkdirSync(uploadDirectory, { recursive: true });
}

//Only names our upload creates (e.g. 1789012345678-482913.png), so nothing else can ever be deleted.
const STORED_NAME = /^\d+-\d+\.(jpe?g|png|gif|webp)$/;

export const removeProfileImageFile = async (fileName) => {
    if (!fileName || !STORED_NAME.test(fileName)) return;
    try {
        await fsPromises.unlink(path.join(uploadDirectory, fileName));
    } catch (error) {
        if (error.code !== 'ENOENT') console.error(`Fail to delete the profile image ${fileName} due to: ` + error);
    }
};

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDirectory),
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e6);
        cb(null, `${uniqueSuffix}${path.extname(file.originalname).toLowerCase()}`);
    }
});

const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const allowedExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];

const upload = multer({
    storage,
    fileFilter: (req, file, cb) => {
        const ok = allowedTypes.includes(file.mimetype) && allowedExtensions.includes(path.extname(file.originalname).toLowerCase());
        if (ok) cb(null, true);
        else cb(new Error("Only JPG, PNG, GIF or WEBP images are allowed."), false);
    },
    limits: { fileSize: 5 * 1024 * 1024, files: 1 } //5MB
}).single('image');

//Turns an upload problem (wrong type, too big) into a 400 with a readable message instead of a 500.
export const handleProfileImageUpload = (req, res, next) => {
    upload(req, res, (error) => {
        if (!error) return next();
        const message = error.code === 'LIMIT_FILE_SIZE' ? "The picture must be 5MB or smaller." : error.message;
        res.status(400).json({ success: false, error: message, statusCode: 400 });
    });
};
