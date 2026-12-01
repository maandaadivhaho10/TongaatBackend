
const express = require("express");
const router = express.Router();

const {
  login,
  refreshAccessToken,
  logoutUser,
  getCurrentUser,
} = require("../../controllers/AuthController/authController");
const authenticateToken = require("../../middleware/authMiddleware");
const { googleLogin } = require("../../controllers/AuthController/googleAuthController");



router.post("/login", login);

router.post("/refresh", refreshAccessToken);

router.post("/logout", logoutUser);

router.get("/me", authenticateToken, getCurrentUser);
router.post("/google", googleLogin);





module.exports = router;




