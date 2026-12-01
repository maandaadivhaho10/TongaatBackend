const db = require("../../config/database");

/**
 * Update user profile information
 */
async function updateUserProfile(userId, profileData) {
    const {
        first_name,
        last_name,
        title,
        id_number,
        gender,
        phone_number
    } = profileData;

    // Check whether the user exists
    const [existingUser] = await db.execute(
        `SELECT user_id FROM user WHERE user_id = ?`,
        [userId]
    );

    if (existingUser.length === 0) {
        const error = new Error("User not found.");
        error.statusCode = 404;
        throw error;
    }

    // Check whether the ID number is already used by another user
    if (id_number) {
        const [idOwner] = await db.execute(
            `SELECT user_id FROM user WHERE id_number = ? AND user_id <> ? LIMIT 1`,
            [id_number, userId]
        );

        if (idOwner.length > 0) {
            const error = new Error(
                "This ID number is already registered to another account."
            );
            error.statusCode = 409;
            throw error;
        }
    }

    // Update user information
    try {
        await db.execute(
            `
            UPDATE user
            SET
                first_name = ?,
                last_name = ?,
                title = ?,
                id_number = ?,
                gender = ?,
                phone_number = ?
            WHERE user_id = ?
            `,
            [
                first_name,
                last_name,
                title || null,
                id_number || null,
                gender,
                phone_number,
                userId
            ]
        );
    } catch (dbError) {
        // Covers a race between the check above and the update
        // (only fires if id_number has a UNIQUE index)
        if (dbError.code === "ER_DUP_ENTRY") {
            const error = new Error(
                "This ID number is already registered to another account."
            );
            error.statusCode = 409;
            throw error;
        }
        throw dbError;
    }

    // Return updated user information
    const [updatedUser] = await db.execute(
        `
        SELECT
            user_id,
            first_name,
            last_name,
            title,
            id_number,
            gender,
            phone_number,
            email
        FROM user
        WHERE user_id = ?
        `,
        [userId]
    );

    return updatedUser[0];
}

module.exports = {
    updateUserProfile
};