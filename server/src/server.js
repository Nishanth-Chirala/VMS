const http = require("http");
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const app = require("./app");
const connectDatabase = require("./config/db");
const env = require("./config/env");
const User = require("./models/User");
const { expireOutdatedVisits } = require("./services/expiryService");

async function start() {
  await connectDatabase();
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: { origin: env.clientUrl, methods: ["GET", "POST"] }
  });
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("Authentication required."));
      const payload = jwt.verify(token, env.jwtSecret);
      const user = await User.findOne({ _id: payload.sub, isActive: true }).select("_id role approvalStatus tokenVersion");
      if (!user || user.approvalStatus !== "approved") return next(new Error("Account unavailable."));
      if ((payload.tokenVersion || 0) !== user.tokenVersion) return next(new Error("Session is no longer valid."));
      socket.data.user = user;
      next();
    } catch (error) {
      next(error);
    }
  });
  app.set("io", io);
  await expireOutdatedVisits(io);
  const expiryTimer = setInterval(() => {
    expireOutdatedVisits(io).catch((error) => console.error("Visit expiry job failed:", error));
  }, 15 * 60 * 1000);
  expiryTimer.unref();
  server.listen(env.port, () => console.log(`Smart VMS API listening on port ${env.port}`));
}

start().catch((error) => {
  console.error("Server startup failed:", error);
  process.exitCode = 1;
});
