const express = require("express");
const { speakText, askBoardroom } = require("../controllers/voice.controller");

const router = express.Router();

router.post("/speak", speakText);
router.post("/ask", askBoardroom);

module.exports = router;
