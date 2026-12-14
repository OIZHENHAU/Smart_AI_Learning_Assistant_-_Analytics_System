import nodeemailer from 'nodemailer';
import dotenv from 'dotenv';
dotenv.config();

const transporter = nodeemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD
    }
});

export const sendResetPasswordEmail = async (email, username, resetUrl) => {
    await transporter.sendMail({
        from: `"LearnAI" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: "Reset your LearnAI password.",
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 480px; margin: auto">
                <h2 style="color: #9333ea;">Reset your Password</h2>
                <p> Hello ${username}, </p>
                <p>
                We received a request to reset your password. Please click the button below to reset your password.
                The link will expire in <b>15 minutes</b>.
                </p>
                <p style='text-align: center; margin: 24px 0;'>
                    <a href="${resetUrl}" style="background: #9333ea; color: #fff; padding: 12px 24px;
                        border-radius: 8px; text-decoration: none; font-weight: bold;">Reset Password</a>
                </p>
                <p style="color: #64748b; font-size: 12px;">If you did not request for this, please ignore this email as well. Thank you</p>
            </div>
        `
    });
};

export const sendReminderEmail = async (email, username, title, startTime) => {
    const eventTime = new Date(startTime).toLocaleString('en-MY', { dateStyle: 'medium', timeStyle: 'short' });

    await transporter.sendMail({
        from: `"LearnAI" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: `Reminder: "${title}" is starting soon!`,
        text: `Hello ${username},\n\nThis is a friendly reminder that your event "${title}" is starting at ${eventTime}.\n\nBest regards,\nLearnAI Team`
    })
}