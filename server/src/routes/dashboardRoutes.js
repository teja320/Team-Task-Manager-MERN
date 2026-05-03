const express = require("express");
const Task = require("../models/Task");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", protect, async (req, res, next) => {
  try {
    const filter = req.user.role === "Member" ? { assignedUsers: req.user._id } : {};
    const tasks = await Task.find(filter).select("status dueDate priority");
    const now = new Date();
    const statusCounts = { Todo: 0, "In Progress": 0, Done: 0 };
    const priorityCounts = { Low: 0, Medium: 0, High: 0 };

    tasks.forEach((task) => {
      statusCounts[task.status] += 1;
      priorityCounts[task.priority] += 1;
    });

    res.json({
      totalTasks: tasks.length,
      completedTasks: statusCounts.Done,
      pendingTasks: tasks.length - statusCounts.Done,
      overdueTasks: tasks.filter((task) => task.status !== "Done" && task.dueDate < now).length,
      statusCounts,
      priorityCounts,
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
