const express = require("express");
const mongoose = require("mongoose");
const { body, param, query } = require("express-validator");
const Project = require("../models/Project");
const Task = require("../models/Task");
const Team = require("../models/Team");
const { protect, authorize } = require("../middleware/authMiddleware");
const validate = require("../middleware/validateMiddleware");

const router = express.Router();
const statuses = ["Todo", "In Progress", "Done"];
const priorities = ["Low", "Medium", "High"];
const isObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

const populateTask = (queryBuilder) =>
  queryBuilder
    .populate("project", "name description")
    .populate("assignedUsers", "name email role")
    .populate("createdBy", "name email");

router.get(
  "/",
  protect,
  [
    query("status").optional().isIn(statuses).withMessage("Invalid status"),
    query("project").optional().custom(isObjectId).withMessage("Invalid project id"),
    query("user").optional().custom(isObjectId).withMessage("Invalid user id"),
  ],
  validate,
  async (req, res, next) => {
    try {
      const filter = {};
      if (req.query.status) filter.status = req.query.status;
      if (req.query.project) filter.project = req.query.project;
      if (req.query.user) filter.assignedUsers = req.query.user;
      if (req.user.role === "Member") filter.assignedUsers = req.user._id;

      const tasks = await populateTask(Task.find(filter)).sort({ dueDate: 1, createdAt: -1 });
      res.json(tasks);
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  "/",
  protect,
  authorize("Admin"),
  [
    body("title").trim().isLength({ min: 2 }).withMessage("Title must be at least 2 characters"),
    body("description").optional().trim().isLength({ max: 2000 }).withMessage("Description is too long"),
    body("project").custom(isObjectId).withMessage("Invalid project id"),
    body("assignedUsers").isArray({ min: 1 }).withMessage("Assign at least one user"),
    body("assignedUsers.*").custom(isObjectId).withMessage("Invalid user id"),
    body("status").optional().isIn(statuses).withMessage("Invalid status"),
    body("dueDate").isISO8601().withMessage("Valid due date is required"),
    body("priority").optional().isIn(priorities).withMessage("Invalid priority"),
  ],
  validate,
  async (req, res, next) => {
    try {
      const project = await Project.findById(req.body.project);
      if (!project) return res.status(404).json({ message: "Project not found" });

      const assignees = [...new Set(req.body.assignedUsers)];
      const memberships = await Team.find({ project: project._id, user: { $in: assignees } });

      if (memberships.length !== assignees.length) {
        return res.status(400).json({ message: "Assigned users must be project members" });
      }

      const task = await Task.create({
        title: req.body.title,
        description: req.body.description || "",
        project: project._id,
        assignedUsers: assignees,
        status: req.body.status || "Todo",
        dueDate: req.body.dueDate,
        priority: req.body.priority || "Medium",
        createdBy: req.user._id,
      });

      res.status(201).json(await populateTask(Task.findById(task._id)));
    } catch (error) {
      next(error);
    }
  }
);

router.put(
  "/:id",
  protect,
  [
    param("id").custom(isObjectId).withMessage("Invalid task id"),
    body("title").optional().trim().isLength({ min: 2 }).withMessage("Title must be at least 2 characters"),
    body("description").optional().trim().isLength({ max: 2000 }).withMessage("Description is too long"),
    body("assignedUsers").optional().isArray({ min: 1 }).withMessage("Assign at least one user"),
    body("assignedUsers.*").optional().custom(isObjectId).withMessage("Invalid user id"),
    body("status").optional().isIn(statuses).withMessage("Invalid status"),
    body("dueDate").optional().isISO8601().withMessage("Valid due date is required"),
    body("priority").optional().isIn(priorities).withMessage("Invalid priority"),
  ],
  validate,
  async (req, res, next) => {
    try {
      const task = await Task.findById(req.params.id);
      if (!task) return res.status(404).json({ message: "Task not found" });

      if (req.user.role === "Member") {
        const assigned = task.assignedUsers.some((id) => id.equals(req.user._id));
        const onlyStatus = Object.keys(req.body).every((key) => key === "status");

        if (!assigned) return res.status(403).json({ message: "You can only update assigned tasks" });
        if (!onlyStatus) return res.status(403).json({ message: "Members can update status only" });
      }

      if (req.body.assignedUsers && req.user.role === "Admin") {
        const assignees = [...new Set(req.body.assignedUsers)];
        const memberships = await Team.find({ project: task.project, user: { $in: assignees } });

        if (memberships.length !== assignees.length) {
          return res.status(400).json({ message: "Assigned users must be project members" });
        }
      }

      ["title", "description", "assignedUsers", "status", "dueDate", "priority"].forEach((field) => {
        if (req.body[field] !== undefined) task[field] = req.body[field];
      });

      await task.save();
      res.json(await populateTask(Task.findById(task._id)));
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  "/:id/status",
  protect,
  [
    param("id").custom(isObjectId).withMessage("Invalid task id"),
    body("status").isIn(statuses).withMessage("Invalid status"),
  ],
  validate,
  async (req, res, next) => {
    try {
      const task = await Task.findById(req.params.id);
      if (!task) return res.status(404).json({ message: "Task not found" });

      if (req.user.role === "Member" && !task.assignedUsers.some((id) => id.equals(req.user._id))) {
        return res.status(403).json({ message: "You can only update assigned tasks" });
      }

      task.status = req.body.status;
      await task.save();
      res.json(await populateTask(Task.findById(task._id)));
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  "/:id",
  protect,
  authorize("Admin"),
  [param("id").custom(isObjectId).withMessage("Invalid task id")],
  validate,
  async (req, res, next) => {
    try {
      const task = await Task.findByIdAndDelete(req.params.id);
      if (!task) return res.status(404).json({ message: "Task not found" });
      res.json({ message: "Task deleted" });
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;
