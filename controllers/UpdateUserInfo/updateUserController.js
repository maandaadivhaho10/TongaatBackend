const userService = require("../../UserService/UpdateUserInfo/updateUserService");

const updateUserProfile = async (req, res) => {
    try {
        // Get user ID from authenticated JWT
        const userId = req.user.user_id;

        const {
            first_name,
            last_name,
            title,
            id_number,
            gender,
            phone_number
        } = req.body;

        // Validate required fields (title is optional)
        if (
            !first_name ||
            !last_name ||
            !gender ||
            !phone_number
        ) {
            return res.status(400).json({
                success: false,
                message: "First name, last name, gender and phone number are required."
            });
        }

        if (
            typeof first_name !== "string" ||
            typeof last_name !== "string" ||
            typeof gender !== "string" ||
            typeof phone_number !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid data supplied."
            });
        }

        // Prepare profile data
        const profileData = {
            first_name: first_name.trim(),
            last_name: last_name.trim(),
            title: typeof title === "string" && title.trim() ? title.trim() : null,
            id_number: id_number ? String(id_number).trim() : null,
            gender: gender.trim(),
            phone_number: phone_number.trim()
        };

        const updatedUser = await userService.updateUserProfile(
            userId,
            profileData
        );

        return res.status(200).json({
            success: true,
            message: "User profile updated successfully.",
            data: updatedUser
        });

    } catch (error) {
        console.error("Update User Profile Error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "An error occurred while updating the user profile."
        });
    }
};

module.exports = {
    updateUserProfile
};