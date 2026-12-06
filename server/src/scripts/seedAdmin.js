const bcrypt = require("bcryptjs");
const connectDatabase = require("../config/db");
const User = require("../models/User");
const Department = require("../models/Department");

async function seed() {
  const [email, password, name] = process.argv.slice(2);
  if (!email || !password || !name) {
    throw new Error('Usage: npm run seed -w server -- admin@example.com "StrongPassword10" "Admin Name"');
  }
  if (password.length < 10) throw new Error("Admin password must contain at least 10 characters.");
  await connectDatabase();
  const normalizedEmail = email.toLowerCase().trim();
  if (await User.exists({ email: normalizedEmail })) throw new Error("This email already has a staff account.");
  let department = await Department.findOne({ name: "Administration" });
  if (!department) department = await Department.create({ name: "Administration" });
  const user = await User.create({
    name,
    email: normalizedEmail,
    passwordHash: await bcrypt.hash(password, 12),
    role: "admin",
    department: department._id
  });
  console.log(`Admin created: ${user.email}`);
  process.exitCode = 0;
  await require("mongoose").disconnect();
}

seed().catch(async (error) => {
  console.error(error.message);
  await require("mongoose").disconnect();
  process.exitCode = 1;
});
