
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const { OAuth2Client } = require("google-auth-library");

const db = require("../../config/database");

const {
    createAccessToken,
    createRefreshToken,
    refreshCookieOptions
} = require("../../UserService/RefreshToken/refreshTokenService");

const googleClient = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID
);

const DEFAULT_ROLE_ID = 1;

// =====================================================
// GOOGLE LOGIN / REGISTRATION
// =====================================================

const googleLogin = async (req, res) => {
    const { credential } = req.body;

    if (!credential) {
        return res.status(400).json({
            success: false,
            message: "Google credential is required"
        });
    }

    let connection;

    try {
        // -------------------------------------------------
        // 1. VERIFY GOOGLE CREDENTIAL
        // -------------------------------------------------

        const ticket = await googleClient.verifyIdToken({
            idToken: credential,
            audience: process.env.GOOGLE_CLIENT_ID
        });

        const payload = ticket.getPayload();

        if (
            !payload ||
            !payload.sub ||
            !payload.email ||
            payload.email_verified !== true
        ) {
            return res.status(401).json({
                success: false,
                message: "Google account email could not be verified"
            });
        }

        const googleId = payload.sub;
        const email = payload.email.trim().toLowerCase();

        // Names are important because your application
        // does not allow users to edit their names later.
       const nameParts = (payload.name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

const firstName = payload.given_name || nameParts[0];
const lastName =
    payload.family_name || nameParts.slice(1).join(" ");

        if (!firstName || !lastName) {
            return res.status(400).json({
                success: false,
                message:
                    "Your Google account must provide both a first name and surname."
            });
        }

        // -------------------------------------------------
        // 2. CHECK WHETHER GOOGLE ACCOUNT ALREADY EXISTS
        // -------------------------------------------------

        const [googleUsers] = await db.query(
            `
            SELECT
                user_id,
                role_id,
                first_name,
                last_name,
                gender,
                phone_number,
                email,
                status
            FROM user
            WHERE google_id = ?
            LIMIT 1
            `,
            [googleId]
        );

        let user = googleUsers[0];
        let isNewUser = false;

        // -------------------------------------------------
        // 3. IF GOOGLE ACCOUNT DOES NOT EXIST, CHECK EMAIL
        // -------------------------------------------------

        if (!user) {
            const [existingUsers] = await db.query(
                `
                SELECT user_id, google_id
                FROM user
                WHERE LOWER(email) = LOWER(?)
                LIMIT 1
                `,
                [email]
            );

            if (existingUsers.length > 0) {
                return res.status(409).json({
                    success: false,
                    message:
                        "An account with this email already exists. Please log in using your existing login method before linking Google."
                });
            }

            // -------------------------------------------------
            // 4. CREATE NEW GOOGLE USER
            // -------------------------------------------------

            connection = await db.getConnection();
            await connection.beginTransaction();

            // Confirm that the SMME role exists.
            const [roles] = await connection.query(
                `
                SELECT role_id
                FROM role
                WHERE role_id = ?
                LIMIT 1
                `,
                [DEFAULT_ROLE_ID]
            );

            if (roles.length === 0) {
                throw new Error("Default SMME role does not exist");
            }

            // Your database requires password_hash.
            // Generate a random password the user does not know.
            const randomPassword = crypto
                .randomBytes(48)
                .toString("hex");

            const passwordHash = await bcrypt.hash(
                randomPassword,
                10
            );

            // title is NOT NULL in your database.
            // Google does not provide a title, so use a neutral
            // placeholder until the user supplies one.
            const [insertResult] = await connection.query(
                `
                INSERT INTO user (
                    role_id,
                    first_name,
                    last_name,
                    title,
                    email,
                    password_hash,
                    google_id
                )
                VALUES (?, ?, ?, ?, ?, ?, ?)
                `,
                [
                    DEFAULT_ROLE_ID,
                    firstName,
                    lastName,
                    "Not specified",
                    email,
                    passwordHash,
                    googleId
                ]
            );

            const [createdUsers] = await connection.query(
                `
                SELECT
                    user_id,
                    role_id,
                    first_name,
                    last_name,
                    gender,
                    phone_number,
                    email,
                    status
                FROM user
                WHERE user_id = ?
                LIMIT 1
                `,
                [insertResult.insertId]
            );

            user = createdUsers[0];
            isNewUser = true;

            await connection.commit();
        }

        // -------------------------------------------------
        // 5. CHECK ACCOUNT STATUS
        // -------------------------------------------------

        if (user.status !== "ACTIVE") {
            return res.status(403).json({
                success: false,
                message: "Your account is not active. Please contact support."
            });
        }

        // -------------------------------------------------
        // 6. GENERATE APPLICATION TOKENS
        // -------------------------------------------------

        const accessToken = createAccessToken(user);

        const refreshToken = await createRefreshToken(
            user.user_id
        );

        res.cookie(
            "refreshToken",
            refreshToken,
            refreshCookieOptions()
        );

        // -------------------------------------------------
        // 7. RETURN RESPONSE
        // -------------------------------------------------

        return res.status(isNewUser ? 201 : 200).json({
            success: true,
            message: isNewUser
                ? "Google account created successfully"
                : "Google login successful",
            data: {
                token: accessToken,
                user: {
                    user_id: user.user_id,
                    role_id: user.role_id,
                    first_name: user.first_name,
                    last_name: user.last_name,
                    gender: user.gender,
                    phone_number: user.phone_number,
                    email: user.email
                }
            }
        });

    } catch (error) {
        if (connection) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error("Google registration rollback failed:", rollbackError);
            }
        }

        console.error("Google authentication error:", error);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message:
                    "An account with these details already exists. Please try logging in."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Google authentication failed"
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};

module.exports = {
    googleLogin
};
