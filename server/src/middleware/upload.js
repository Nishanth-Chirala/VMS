const multer = require("multer");
const { AppError } = require("../utils/errors");

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 2 },
  fileFilter: (_req, file, callback) => {
    if (file.fieldname === "workbook" && file.mimetype === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") {
      return callback(null, true);
    }
    if (!allowedTypes.has(file.mimetype)) return callback(new AppError("Only JPG, PNG, WebP, or PDF files are allowed.", 400));
    callback(null, true);
  }
});

module.exports = upload;

function assertFileSignature(file) {
  const buffer = file.buffer;
  const matches = {
    "image/jpeg": buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
    "image/png": buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
    "image/webp": buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP",
    "application/pdf": buffer.length >= 5 && buffer.toString("ascii", 0, 5) === "%PDF-"
  };
  if (!matches[file.mimetype]) throw new AppError("File content does not match its declared type.", 400);
}

module.exports.assertFileSignature = assertFileSignature;
