const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const path = require("path");
const env = require("./config/env");
const authRoutes = require("./routes/authRoutes");
const publicRoutes = require("./routes/publicRoutes");
const visitRoutes = require("./routes/visitRoutes");
const adminRoutes = require("./routes/adminRoutes");
const invitationRoutes = require("./routes/invitationRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const { AppError } = require("./utils/errors");

const app = express();
app.set("trust proxy", 1);
app.use(env.nodeEnv === "production" ? helmet() : helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));

const publicLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  limit: env.rateLimitMax,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Too many requests. Please try again later." }
});
const authLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  limit: Math.min(env.rateLimitMax, 10),
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Too many authentication attempts. Please try again later." }
});
app.get("/api/health", (_req, res) => res.json({ status: "ok", timestamp: new Date().toISOString() }));
app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/public", publicLimiter, publicRoutes);
app.use("/api/visits", visitRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/invitations", invitationRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api", (_req, _res, next) => next(new AppError("API route not found.", 404)));
if (env.nodeEnv === "production") {
  const clientBuild = path.join(__dirname, "../../client/dist");
  app.use(express.static(clientBuild));
  app.get(/.*/, (_req, res) => res.sendFile(path.join(clientBuild, "index.html")));
}
app.use((error, _req, res, _next) => {
  if (res.headersSent) return;
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({ message: error.message });
  }
  if (error.code === 11000) return res.status(409).json({ message: "A record with these details already exists." });
  if (error.name === "ValidationError") return res.status(400).json({ message: error.message });
  if (error.name === "CastError") return res.status(400).json({ message: "Invalid record identifier." });
  if (error.name === "MulterError") {
    return res.status(400).json({ message: error.code === "LIMIT_FILE_SIZE" ? "File must be 5 MB or smaller." : error.message });
  }
  console.error(error);
  res.status(500).json({ message: env.nodeEnv === "production" ? "An unexpected server error occurred." : error.message });
});

module.exports = app;
