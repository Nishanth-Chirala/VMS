const router = require("express").Router();
const visitor = require("../controllers/visitorController");
const department = require("../controllers/departmentController");
const upload = require("../middleware/upload");
const rateLimit = require("express-rate-limit");
const otpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Too many verification requests. Please try again later." }
});

router.get("/hosts", visitor.listHosts);
router.get("/departments", department.publicList);
router.get("/invitations/:token", visitor.getInvitation);
router.post(
  "/visitors/request",
  otpLimiter,
  visitor.requestEmailVerification
);
router.post(
  "/visitors/verify-email",
  upload.fields([{ name: "photo", maxCount: 1 }, { name: "idProof", maxCount: 1 }]),
  visitor.verifyEmail
);
router.get("/track/:token", visitor.trackVisit);
router.get("/pass/:token", visitor.getVisitorPass);

module.exports = router;
