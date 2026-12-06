const router = require("express").Router();
const visitor = require("../controllers/visitorController");
const { authenticate, allowRoles } = require("../middleware/auth");

router.use(authenticate);
router.get("/", allowRoles("admin", "employee", "security"), visitor.listVisits);
router.post("/", allowRoles("admin", "employee", "security"), visitor.createStaffVisit);
router.post("/scan", allowRoles("security"), visitor.scanPass);
router.get("/visitors/:id/documents/:kind", allowRoles("admin", "employee"), visitor.privateDocument);
router.patch("/:id/decision", allowRoles("admin", "employee"), visitor.decideVisit);
router.patch("/:id/cancel", allowRoles("admin", "employee"), visitor.cancelVisit);

module.exports = router;
