
const { Resend } = require("resend");

if (!process.env.RESEND_API_KEY) {
    throw new Error("RESEND_API_KEY is missing from environment variables");
}

const resend = new Resend(process.env.RESEND_API_KEY);

const sendEmail = async ({ to, subject, html, text }) => {
    try {
        const { data, error } = await resend.emails.send({
            from: process.env.EMAIL_FROM || "onboarding@resend.dev",
            to: Array.isArray(to) ? to : [to],
            subject,
            html,
            ...(text ? { text } : {}),
        });

        if (error) {
            console.error("Resend email error:", error);
            throw new Error(error.message);
        }

        console.log("Email successfully submitted to Resend:", data.id);

        return {
            success: true,
            messageId: data.id,
        };

    } catch (error) {
        console.error("Email service failed:", error.message);
        throw error;
    }
};

module.exports = { sendEmail };
