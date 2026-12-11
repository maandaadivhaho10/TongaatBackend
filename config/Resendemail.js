
const { Resend } = require("resend");

const resend = new Resend(process.env.RESEND_API_KEY);

async function sendEmail({ to, subject, html }) {
    try {
        const { data, error } = await resend.emails.send({
            from: process.env.EMAIL_FROM,
            to,
            subject,
            html
        });

        if (error) {
            console.error("Resend email error:", error);
            throw new Error(error.message);
        }

        return data;

    } catch (error) {
        console.error("Email sending failed:", error);
        throw error;
    }
}

module.exports = {
    sendEmail
};
