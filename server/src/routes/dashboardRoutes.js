const router = require("express").Router();
const admin = require("../controllers/adminController");
const { authenticate, allowRoles } = require("../middleware/auth");

router.get("/", authenticate, allowRoles("admin", "employee", "security"), admin.dashboard);
module.exports = router;
