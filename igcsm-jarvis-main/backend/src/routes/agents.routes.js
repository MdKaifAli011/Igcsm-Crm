const express = require("express");
const {
  listAgents,
  runAgentTask,
} = require("../controllers/agents.controller");

const router = express.Router();

router.get("/", listAgents);
router.post("/run", runAgentTask);

module.exports = router;
