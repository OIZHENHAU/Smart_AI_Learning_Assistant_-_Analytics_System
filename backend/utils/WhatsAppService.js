import db from '../config/MySQL.js';

export const sendWhatsAppReminder = async (phoneNumber, username, title, startTime) => {
    const eventTime = new Date(startTime).toLocaleString('en-MY', { dateStyle: 'medium', timeStyle: 'short' });

    const response = await fetch(`https://graph.facebook.com/v23.0/${process.env.WHATSAPP_PHONE_ID}/messages`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${process.env.WHATSAPP_TOKEN}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: phoneNumber,
            type: 'text',
            text: {
                body: `Hello ${username},\n\nThis is a friendly reminder that your event *${title}* is starting at *${eventTime}*.\n\nBest regards,\nLearnAI Team`
            }
        })
    });

    const result = await response.text();
    console.log("WhatsApp API response:", response.status, result);

    if (!response.ok) {
        throw new Error(`Failed to send WhatsApp message: ${result}`);
    }
}