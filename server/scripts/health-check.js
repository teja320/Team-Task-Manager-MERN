const assert = require("node:assert/strict");

const app = require("../src/app");
const User = require("../src/models/User");
const Project = require("../src/models/Project");
const Team = require("../src/models/Team");
const Task = require("../src/models/Task");

assert.equal(typeof app, "function", "Express app should load");
assert.equal(User.modelName, "User", "User model should load");
assert.equal(Project.modelName, "Project", "Project model should load");
assert.equal(Team.modelName, "Team", "Team model should load");
assert.equal(Task.modelName, "Task", "Task model should load");

console.log("Server health check passed.");
