
const { sendEmail } = require("../config/Resendemail");

async function sendOtpEmail(email, otp) {

    await sendEmail({
        to: email,
        subject: "TongaatSMME Registration OTP 2",
        html: `
            <div>
                <h2>Registration Verification</h2>

                <p>Your OTP is:</p>

                <h1>${otp}</h1>

                <p>This OTP will expire in 5 minutes.</p>

                <p>
                    If you did not request this registration,
                    please ignore this email.
                </p>
            </div>
        `
    });
}

module.exports = {
    sendOtpEmail
};
