import { validationResult } from 'express-validator';

//Stop the request if any express-validator rule failed
const validate = (req, res, next) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.status(400).json({
            success: false,
            error: errors.array()[0].msg,
            statusCode: 400
        });
    }

    next();
};

export default validate;