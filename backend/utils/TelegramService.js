export const sendTelegramReminder = async (chatId, username, title, startTime) => {
    const eventTime = new Date(startTime).toLocaleString('en-MY', { dateStyle: 'medium', timeStyle: 'short' });

    const response = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            chat_id: chatId,
            text: `Hello ${username},\n\nThis is a friendly reminder that your event "${title}" is starting at ${eventTime}.\n\nBest regards,\nLearnAI Team`
        })
    });

    if (!response.ok) {
        throw new Error(`Failed to send Telegram message: ${await response.text()}`);
    }
}
