const {
  createManagedUser,
  deleteUser: deleteManagedUser
} = require("../../UserService/SuperAdmin/userManagementService");

// CREATE USER
const createUser = async (req, res) => {
  try {
    const createdBy = req.user.user_id;

    const user = await createManagedUser(
      req.body,
      createdBy
    );

    return res.status(201).json({
      success: true,
      message: "User created successfully",
      data: user,
    });

  } catch (error) {
    console.error("Create user error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message:
        error.statusCode || error.code === "ER_DUP_ENTRY"
          ? error.message
          : "Unable to create user",
    });
  }
};

// DELETE USER
const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate user ID
    if (!/^[1-9]\d*$/.test(id || "")) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const deletedBy = req.user.user_id;

    // Prevent admin from deleting their own account
    if (Number(id) === Number(deletedBy)) {
      return res.status(403).json({
        success: false,
        message: "You cannot delete your own account",
      });
    }

    const result = await deleteManagedUser(
      Number(id),
      deletedBy
    );

    return res.status(200).json({
      success: true,
      message: "User deleted successfully",
      data: result,
    });

  } catch (error) {
    console.error("Delete user error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Failed to delete user",
    });
  }
};

module.exports = {
  createUser,
  deleteUser,
};