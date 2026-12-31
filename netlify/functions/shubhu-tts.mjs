const DEFAULT_REFERENCE_ID = "b1ea4c8c927e4129986b6a2a1c090978";
const DEFAULT_MODEL = "s2.1-pro-free";
const MAX_TEXT_LENGTH = 600;

export async function handler(event) {
  if (event.httpMethod === "OPTIONS") {
    return {
      statusCode: 204,
      headers: {
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      },
      body: "",
    };
  }

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Method not allowed" }),
    };
  }

  const apiKey = (process.env.FISH_AUDIO_API_KEY || "").trim();
  const referenceId = (process.env.FISH_AUDIO_REFERENCE_ID || DEFAULT_REFERENCE_ID).trim();
  const model = (process.env.FISH_AUDIO_MODEL || DEFAULT_MODEL).trim();

  if (!apiKey) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        error: "FISH_AUDIO_API_KEY is not configured in Netlify environment variables.",
      }),
    };
  }

  let text = "";
  try {
    const parsed = JSON.parse(event.body || "{}");
    text = String(parsed?.text || "").trim().slice(0, MAX_TEXT_LENGTH);
  } catch {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Invalid JSON body" }),
    };
  }

  if (!text) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Missing text" }),
    };
  }

  try {
    const taggedText = `[pitch up] [cheerful] ${text}`;
    const res = await fetch("https://api.fish.audio/v1/tts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        model,
      },
      body: JSON.stringify({
        text: taggedText,
        reference_id: referenceId,
        format: "mp3",
        mp3_bitrate: 128,
        latency: "normal",
        normalize: true,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("Fish Audio TTS error:", res.status, errText);
      return {
        statusCode: res.status,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Fish Audio request failed", status: res.status }),
      };
    }

    const audioBuffer = Buffer.from(await res.arrayBuffer());
    return {
      statusCode: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
      body: audioBuffer.toString("base64"),
      isBase64Encoded: true,
    };
  } catch (err) {
    console.error("Fish Audio TTS proxy failed:", err);
    return {
      statusCode: 502,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Failed to reach Fish Audio API" }),
    };
  }
}
