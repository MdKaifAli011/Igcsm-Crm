const { MsEdgeTTS, OUTPUT_FORMAT } = require("msedge-tts");

function cleanForSpeech(text) {
  return text
    .replace(/[*_`#>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function synthesizeSpeech({ text, voiceId = "en-IN-NeerjaNeural" }) {
  const spokenText = cleanForSpeech(String(text || ""));
  if (!spokenText) {
    throw new Error("Text is required for speech synthesis");
  }

  const tts = new MsEdgeTTS();
  await tts.setMetadata(
    voiceId,
    OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
  );

  const { audioStream } = tts.toStream(spokenText);
  const chunks = [];

  await new Promise((resolve, reject) => {
    audioStream.on("data", (chunk) => chunks.push(chunk));
    audioStream.on("end", resolve);
    audioStream.on("error", reject);
  });

  const buffer = Buffer.concat(chunks);
  return {
    mimeType: "audio/mpeg",
    base64: buffer.toString("base64"),
  };
}

module.exports = {
  synthesizeSpeech,
};
