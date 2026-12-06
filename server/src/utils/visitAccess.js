function canAccessVisit(user, visit) {
  const hostId = visit.host?._id || visit.host;
  return user.role === "admin" || String(hostId) === String(user._id);
}

module.exports = { canAccessVisit };
