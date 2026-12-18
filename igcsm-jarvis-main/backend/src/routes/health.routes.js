const express = require("express");

const router = express.Router();

router.get("/", (req, res) => {
  res.json({
    ok: true,
    service: "igcsm-jarvis-backend",
    department: "digital-marketing",
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
