const jwt = require("jsonwebtoken");

// Checks the token and sets req.user
function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: "Please log in." });
  }
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: "Session expired. Please log in again." });
  }
}

// Admin and staff only (customer tokens are rejected)
function requireStaff(req, res, next) {
  if (req.user?.role === "admin" || req.user?.role === "staff") {
    return next();
  }
  res.status(403).json({ message: "Staff access only." });
}

// Admin only
function requireAdmin(req, res, next) {
  if (req.user?.role === "admin") {
    return next();
  }
  res.status(403).json({ message: "Admin access only." });
}

// Customer tokens only
function requireCustomer(req, res, next) {
  if (req.user?.role === "customer") {
    return next();
  }
  res.status(403).json({ message: "Customer access only." });
}

module.exports = { requireAuth, requireStaff, requireAdmin, requireCustomer };