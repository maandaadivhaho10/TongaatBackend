const authService = require("../../UserService/userService");
const db = require("../../config/database");
const { createOtp } = require("../../UserService/otpService");
const { sendOtpEmail } = require("../../UserService/emailService");

// 1 = SMME_TEAM
const DEFAULT_ROLE_ID = 1;

// Errors thrown by userService that map to a specific HTTP response
const KNOWN_ERRORS = {
    "Email is already registered": 409,
    "Invalid role": 400
};

const createUser = async (req, res) => {
      console.log("UPDATED CREATE USER CONTROLLER CALLED");

    console.log("Request body:", req.body);

    const {
        title,
        first_name,
        last_name,
        gender,
        phone_number,
        email,
        password
    } = req.body;

    // -------------------------------------------------
    // VALIDATE FIRST
    // -------------------------------------------------

    if (!title || !first_name || !last_name || !email || !password) {
        return res.status(400).json({
            success: false,
            message:
                "Title, first name, last name, email and password are required"
        });
    }

    // -------------------------------------------------
    // CREATE USER + OTP + EMAIL IN ONE TRANSACTION
    // -------------------------------------------------

    let connection;

    try {

        connection = await db.getConnection();
        await connection.beginTransaction();

        const user = await authService.createUser(connection, {
            role_id: DEFAULT_ROLE_ID,
            title,
            first_name,
            last_name,
            gender,
            phone_number,
            email,
            password
        });

        const otp = await createOtp(connection, user.user_id);

        // Send OTP email
        await sendOtpEmail(user.email, otp);

        await connection.commit();

        console.log("ED Team user created:", user.user_id);

        return res.status(201).json({
            success: true,
            message:
                "ED Team user created successfully. OTP has been sent to the user's email.",
            data: {
                user_id: user.user_id,
                role_id: user.role_id,
                role_name: user.role_name,
                title: user.title,
                first_name: user.first_name,
                last_name: user.last_name,
                email: user.email
            }
        });

    } catch (error) {

        if (connection) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error("Rollback failed:", rollbackError);
            }
        }

        console.error("Create ED Team user error:", error);

        // Known business errors
        const status = KNOWN_ERRORS[error.message];

        if (status) {
            return res.status(status).json({
                success: false,
                message: error.message
            });
        }

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "Email is already registered"
            });
        }

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });

    } finally {

        if (connection) {
            connection.release();
        }
    }
};

module.exports = { createUser };