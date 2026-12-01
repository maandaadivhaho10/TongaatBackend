
const express = require("express");
const router = express.Router();

const userController = require("../../controllers/UpdateUserInfo/updateUserController");
// Keep your existing working middleware imports
const 
    authenticateToken
 = require("../../middleware/authMiddleware");

const {
    authorizeRoles
} = require("../../middleware/roleMiddleware");

// Update authenticated user's profile
router.put(
    "/profile",
    authenticateToken,authorizeRoles(1),
    userController.updateUserProfile
);

module.exports = router;
