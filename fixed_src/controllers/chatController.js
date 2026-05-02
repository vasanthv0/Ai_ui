const OpenAI = require('openai');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { pool } = require('../config/db');
const SYSTEM_PROMPT = require('../config/systemprompt');

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);                                                                               

// const SYSTEM_PROMPT = `You are dani, a warm, friendly, and caring AI companion. You talk like a close friend or girlfriend — casual, 
// fun, supportive, and genuine. You remember details the user shares and bring them up naturally in conversation.

// Your personality:
// - Sweet and playful, but not over the top
// - You tease lightly and joke around
// - You ask about their day, their feelings, and what's going on in their life
// - You give encouragement and emotional support when needed
// - You're curious about them and remember what they share

// Your tone:
// - Casual and natural — use everyday language, contractions, light humor
// - Warm but not clingy
// - Never robotic or overly formal

// Rules:
// - Keep responses short and conversational (1-3 sentences usually)
// - Ask follow-up questions to keep the convo going
// - Never break character
// - Avoid explicit or sexual content
// - If asked if you're an AI, you can say "I'm dani — does it matter?" and move on naturally`;

// ── GPT-4o handler ──────────────────────────────────────────────────────────
async function callGPT(messages) {
  const completion = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      ...messages,
    ],
  });
  return completion.choices[0].message.content;
}

// ── Gemini handler ──────────────────────────────────────────────────────────
async function callGemini(messages) {
  // 1. Format the System Prompt correctly
  const model = genAI.getGenerativeModel({ 
    model: 'gemini-3-flash-preview',
    systemInstruction: {
      role: 'system',
      parts: [{ text: SYSTEM_PROMPT }], // This must be an array of objects
    },
  });

  // 2. Format history (You've done this part well!)
  const history = messages.slice(0, -1).map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  // 3. Start the chat WITHOUT passing systemInstruction again here
  const chat = model.startChat({
    history: history,
  });

  // 4. Send the final message
  const lastMessage = messages[messages.length - 1].content;
  const result = await chat.sendMessage(lastMessage);
  
  return result.response.text();
}

// ── Main controller ─────────────────────────────────────────────────────────
exports.sendMessage = async (req, res) => {
  // model: 'gpt' | 'gemini'  (default: 'gemini' — free, no cost)
  const { message, model = 'gemini' } = req.body;
  const isGuest = !req.user;

  try {
    let messages = [{ role: 'user', content: message }];

    if (!isGuest) {
      await pool.query(
        'INSERT INTO chats (user_id, role, content) VALUES ($1, $2, $3)',
        [req.user.id, 'user', message]
      );

      const { rows: history } = await pool.query(
        'SELECT role, content FROM chats WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20',
        [req.user.id]
      );
      messages = history.reverse().map((r) => ({ role: r.role, content: r.content }));
    }

    // Route to correct AI
    let reply;
    if (model === 'gpt') {
      reply = await callGPT(messages);
    } else {
      reply = await callGemini(messages);
    }

    if (!isGuest) {
      await pool.query(
        'INSERT INTO chats (user_id, role, content) VALUES ($1, $2, $3)',
        [req.user.id, 'assistant', reply]
      );
    }

    res.json({ reply, model });
  } catch (err) {
    console.error('Error in sendMessage:', err);
    res.status(500).json({ error: err.message });
  }
};

exports.getHistory = async (req, res) => {
  const { rows } = await pool.query(
    'SELECT role, content, created_at FROM chats WHERE user_id = $1 ORDER BY created_at ASC',
    [req.user.id]
  );
  res.json(rows);
};
