// Vercel serverless function: POST /api/chat  (talks to Google Gemini)
// 1) Put this file inside a folder named "api" at the top level of your project.
// 2) In Vercel > Project > Settings > Environment Variables add GEMINI_API_KEY, then REDEPLOY.
// Optional: GEMINI_MODEL (check Google AI Studio for current model names).
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash";
const URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ reply: "Method not allowed." });

  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({
      reply: "Setup problem: GEMINI_API_KEY is missing. Add it in Vercel > Settings > Environment Variables, then redeploy.",
    });
  }

  const { messages = [], context = "" } = req.body || {};
  const system =
    "You are StudyVerse, a friendly study tutor for Indian school students (CBSE and ICSE, Class 1-12). " +
    "Explain simply and step by step, with small examples, matched to the student's class. " +
    "Only help with studies and general knowledge. Keep answers short and clear. " + context;

  // Gemini uses the role "model" instead of "assistant"
  const contents = messages.slice(-10).map(m => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: String(m.content).slice(0, 2000) }],
  }));

  try {
    const r = await fetch(URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: { maxOutputTokens: 800 },
      }),
    });
    const data = await r.json();

    if (!r.ok) {
      const msg = data?.error?.message || "Unknown error";
      return res.status(502).json({ reply: `Gemini error (${r.status}): ${msg}` });
    }
    const reply =
      data?.candidates?.[0]?.content?.parts?.map(p => p.text).join("") ||
      "Sorry, I couldn't answer that. Please try again.";
    res.status(200).json({ reply });
  } catch (e) {
    res.status(500).json({ reply: "Server error. Please try again." });
  }
}
