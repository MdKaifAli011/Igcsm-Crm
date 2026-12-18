const express = require("express");
const { getTasks, approveTask } = require("../controllers/tasks.controller");

const router = express.Router();

router.get("/", getTasks);
router.post("/:id/approve", approveTask);

module.exports = router;
