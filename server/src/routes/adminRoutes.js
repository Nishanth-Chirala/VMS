const router = require("express").Router();
const admin = require("../controllers/adminController");
const { authenticate, allowRoles } = require("../middleware/auth");
const upload = require("../middleware/upload");

router.use(authenticate);
router.use(allowRoles("admin"));
router.get("/dashboard", admin.dashboard);
router.get("/users", admin.listUsers);
router.post("/users", admin.createUser);
router.patch("/users/:id", admin.updateUser);
router.patch("/users/:id/registration", admin.reviewStaffRegistration);
router.get("/departments", admin.listDepartments);
router.post("/departments", admin.createDepartment);
router.patch("/departments/:id", admin.updateDepartment);
router.post("/visits/import", upload.single("workbook"), admin.importVisits);
router.get("/reports.xlsx", admin.exportExcel);
router.get("/reports.pdf", admin.exportPdf);
router.get("/activity", admin.listActivity);
router.post("/retention/purge", admin.purgeExpiredVisitors);

module.exports = router;
