const express = require("express");
const jwt = require("jsonwebtoken");
const { body } = require("express-validator");
const User = require("../models/User");
const { protect } = require("../middleware/authMiddleware");
const validate = require("../middleware/validateMiddleware");

const router = express.Router();

const createToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

const sendSession = (res, user, statusCode = 200) => {
  res.status(statusCode).json({
    token: createToken(user),
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  });
};

router.post(
  "/signup",
  [
    body("name").trim().isLength({ min: 2 }).withMessage("Name must be at least 2 characters"),
    body("email").isEmail().withMessage("Valid email is required").normalizeEmail(),
    body("password").isLength({ min: 6 }).withMessage("Password must be at least 6 characters"),
    body("role").optional().isIn(["Admin", "Member"]).withMessage("Role must be Admin or Member"),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { name, email, password, role = "Member" } = req.body;
      const exists = await User.findOne({ email });

      if (exists) {
        return res.status(409).json({ message: "Email is already registered" });
      }

      const user = await User.create({ name, email, password, role });
      sendSession(res, user, 201);
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  "/login",
  [
    body("email").isEmail().withMessage("Valid email is required").normalizeEmail(),
    body("password").notEmpty().withMessage("Password is required"),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { email, password } = req.body;
      const user = await User.findOne({ email }).select("+password");

      if (!user || !(await user.comparePassword(password))) {
        return res.status(401).json({ message: "Invalid email or password" });
      }

      sendSession(res, user);
    } catch (error) {
      next(error);
    }
  }
);

router.get("/me", protect, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
