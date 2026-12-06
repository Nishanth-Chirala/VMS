const router = require("express").Router();
const auth = require("../controllers/authController");
const { authenticate } = require("../middleware/auth");

router.post("/login", auth.login);
router.post("/staff-signup/request-code", auth.requestStaffSignupCode);
router.post("/staff-signup/verify-code", auth.verifyStaffSignupCode);
router.post("/forgot-password", auth.forgotPassword);
router.post("/reset-password", auth.resetPassword);
router.get("/me", authenticate, auth.me);

module.exports = router;
