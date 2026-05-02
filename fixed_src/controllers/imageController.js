const OpenAI = require("openai");
const { GoogleGenAI } = require("@google/genai");
const { pool } = require("../config/db");

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Valid DALL-E 3 sizes
const VALID_SIZES = ["1024x1024", "1024x1792", "1792x1024"];

// ── DALL-E 3 (OpenAI) ───────────────────────────────────────────────────────
async function generateWithDallE({ prompt, size, style, quality }) {
  size = size.replace("×", "x");
  if (!VALID_SIZES.includes(size)) size = "1024x1024";
  style = (style || "vivid").toLowerCase();
  quality = (quality || "standard").toLowerCase();

  const response = await openai.images.generate({
    model: "dall-e-3",
    prompt,
    n: 1,
    size,
    style,
    quality,
  });

  return response.data[0].url; // returns a URL string
}

// ── Imagen 3 (Google Gemini) ────────────────────────────────────────────────
async function generateWithImagen({ prompt }) {
  const response = await genAI.models.generateImages({
    model: "imagen-3.0-generate-002",
    prompt,
    config: { numberOfImages: 1 },
  });

  // Imagen returns base64 bytes — convert to data URL so frontend can display it
  const base64 = response.generatedImages[0].image.imageBytes;
  return `data:image/png;base64,${base64}`;
}

// ── Main controller ─────────────────────────────────────────────────────────
// model: 'dalle' | 'imagen'  (default: 'dalle')
exports.generate = async (req, res) => {
  const {
    prompt,
    size = "1024x1024",
    style = "vivid",
    quality = "standard",
    model = "dalle",
  } = req.body;

  if (!prompt) return res.status(400).json({ error: "Prompt is required." });

  try {
    let url;

    if (model === "imagen") {
      url = await generateWithImagen({ prompt });
    } else {
      url = await generateWithDallE({ prompt, size, style, quality });
    }

    // Save to DB (url may be a data URL for Imagen or a CDN link for DALL-E)
    await pool.query(
      "INSERT INTO images (user_id, prompt, url) VALUES ($1, $2, $3)",
      [req.user.id, prompt, url],
    );

    res.json({ url, prompt, model });
  } catch (err) {
    if (err.code === "billing_hard_limit_reached") {
      return res.status(402).json({
        error: "API limit reached. Please try again later.",
      });
    }

    res.status(500).json({
      error: "Image generation failed",
    });
  }
};

exports.getHistory = async (req, res) => {
  const { rows } = await pool.query(
    "SELECT * FROM images WHERE user_id = $1 ORDER BY created_at DESC",
    [req.user.id],
  );
  res.json(rows);
};
