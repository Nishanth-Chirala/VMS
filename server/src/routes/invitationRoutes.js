const router = require("express").Router();
const admin = require("../controllers/adminController");
const { authenticate, allowRoles } = require("../middleware/auth");

router.use(authenticate, allowRoles("admin", "employee"));
router.post("/", admin.createInvitation);

module.exports = router;
