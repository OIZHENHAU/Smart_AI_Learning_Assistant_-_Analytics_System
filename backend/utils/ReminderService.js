import db from '../config/MySQL.js';
import { sendReminderEmail } from './EmailService.js';
import { sendWhatsAppReminder } from './WhatsAppService.js';

const ReminderService = {
    async scheduleReminder({ eventId, userId, remindAt, minutesBefore }) {
        await db.execute(
            `INSERT INTO event_reminders (event_id, user_id, remind_at, minutes_before) VALUES (?, ?, ?, ?)`,
            [eventId, userId, remindAt, minutesBefore]
        );
    },

    async cancelReminder({ eventId, userId }) {
        const [result] = await db.execute(
            `DELETE FROM event_reminders WHERE event_id = ? AND user_id = ? AND sent = FALSE`,
            [eventId, userId]
        );

        return result.affectedRows > 0;
    },

    async processDueReminders() {
        const [dueReminders] = await db.execute(
            `
            SELECT er.id, ce.title, ce.start_time, u.email, u.username, u.phone_number
            FROM event_reminders er
            JOIN calendar_events ce ON ce.id = er.event_id
            JOIN users u ON u.id = er.user_id
            WHERE er.sent = FALSE AND er.remind_at <= NOW() AND ce.start_time > NOW()
            `
        );

        for (const reminder of dueReminders) {
            try {
                //Every user gets the email
                await sendReminderEmail(reminder.email, reminder.username, reminder.title, reminder.start_time);
                await db.execute(`UPDATE event_reminders SET sent = TRUE WHERE id = ?`, [reminder.id]);

                //WhatsApp is sent as well if the user has a phone number
                if (reminder.phone_number) {
                    await sendWhatsAppReminder(reminder.phone_number, reminder.username, reminder.title, reminder.start_time);
                }

            } catch (error) {
                console.error(`Fail to send the reminder ${reminder.id} due to: ` + error);
            }
        }
    }
};

export default ReminderService;