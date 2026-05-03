const express = require("express");
const mongoose = require("mongoose");
const { body, param } = require("express-validator");
const Project = require("../models/Project");
const Task = require("../models/Task");
const Team = require("../models/Team");
const User = require("../models/User");
const { protect, authorize } = require("../middleware/authMiddleware");
const validate = require("../middleware/validateMiddleware");

const router = express.Router();
const isObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

router.get("/", protect, async (req, res, next) => {
  try {
    let filter = {};

    if (req.user.role === "Member") {
      const memberships = await Team.find({ user: req.user._id }).select("project");
      filter = { _id: { $in: memberships.map((membership) => membership.project) } };
    }

    const projects = await Project.find(filter).populate("createdBy", "name email").sort({ createdAt: -1 });
    const teams = await Team.find({ project: { $in: projects.map((project) => project._id) } }).populate(
      "user",
      "name email role"
    );

    res.json(
      projects.map((project) => ({
        ...project.toObject(),
        members: teams.filter((team) => team.project.equals(project._id)).map((team) => team.user),
      }))
    );
  } catch (error) {
    next(error);
  }
});

router.post(
  "/",
  protect,
  authorize("Admin"),
  [
    body("name").trim().isLength({ min: 2 }).withMessage("Project name must be at least 2 characters"),
    body("description").optional().trim().isLength({ max: 1000 }).withMessage("Description is too long"),
    body("memberIds").optional().isArray().withMessage("memberIds must be an array"),
    body("memberIds.*").optional().custom(isObjectId).withMessage("Invalid member id"),
  ],
  validate,
  async (req, res, next) => {
    try {
      const project = await Project.create({
        name: req.body.name,
        description: req.body.description || "",
        createdBy: req.user._id,
      });
      const memberIds = [...new Set([req.user._id.toString(), ...(req.body.memberIds || [])])];

      await Team.insertMany(
        memberIds.map((user) => ({ project: project._id, user, addedBy: req.user._id })),
        { ordered: false }
      ).catch(() => null);

      const populated = await Project.findById(project._id).populate("createdBy", "name email");
      res.status(201).json(populated);
    } catch (error) {
      next(error);
    }
  }
);

router.put(
  "/:id",
  protect,
  authorize("Admin"),
  [
    param("id").custom(isObjectId).withMessage("Invalid project id"),
    body("name").optional().trim().isLength({ min: 2 }).withMessage("Project name must be at least 2 characters"),
    body("description").optional().trim().isLength({ max: 1000 }).withMessage("Description is too long"),
  ],
  validate,
  async (req, res, next) => {
    try {
      const update = {};
      if (req.body.name !== undefined) update.name = req.body.name;
      if (req.body.description !== undefined) update.description = req.body.description;

      const project = await Project.findByIdAndUpdate(req.params.id, update, {
        new: true,
        runValidators: true,
      });

      if (!project) return res.status(404).json({ message: "Project not found" });
      res.json(project);
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  "/:id",
  protect,
  authorize("Admin"),
  [param("id").custom(isObjectId).withMessage("Invalid project id")],
  validate,
  async (req, res, next) => {
    try {
      const project = await Project.findByIdAndDelete(req.params.id);
      if (!project) return res.status(404).json({ message: "Project not found" });

      await Promise.all([Team.deleteMany({ project: project._id }), Task.deleteMany({ project: project._id })]);
      res.json({ message: "Project deleted" });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  "/:id/members",
  protect,
  authorize("Admin"),
  [
    param("id").custom(isObjectId).withMessage("Invalid project id"),
    body("userIds").isArray({ min: 1 }).withMessage("At least one user id is required"),
    body("userIds.*").custom(isObjectId).withMessage("Invalid user id"),
  ],
  validate,
  async (req, res, next) => {
    try {
      const project = await Project.findById(req.params.id);
      if (!project) return res.status(404).json({ message: "Project not found" });

      const users = await User.find({ _id: { $in: req.body.userIds } }).select("_id");
      await Team.insertMany(
        users.map((user) => ({ project: project._id, user: user._id, addedBy: req.user._id })),
        { ordered: false }
      ).catch(() => null);

      const members = await Team.find({ project: project._id }).populate("user", "name email role");
      res.json(members.map((member) => member.user));
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  "/:id/members/:userId",
  protect,
  authorize("Admin"),
  [
    param("id").custom(isObjectId).withMessage("Invalid project id"),
    param("userId").custom(isObjectId).withMessage("Invalid user id"),
  ],
  validate,
  async (req, res, next) => {
    try {
      await Team.deleteOne({ project: req.params.id, user: req.params.userId });
      await Task.updateMany({ project: req.params.id }, { $pull: { assignedUsers: req.params.userId } });
      res.json({ message: "Member removed" });
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;
