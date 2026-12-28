// Vercel serverless endpoint. Set GEMINI_API_KEY in Vercel Environment Variables.
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: "GEMINI_API_KEY is not configured" });

  const { mode = "translate", text = "", from = "German", to = "Bengali" } = req.body || {};
  if (typeof text !== "string" || !text.trim()) {
    return res.status(400).json({ error: "Please enter some text first." });
  }
  if (text.length > 8000) return res.status(413).json({ error: "Text is too long. Please keep it under 8,000 characters." });

  const modeInstructions = {
    translate: `Translate the user's text from ${from} to ${to}. Give a natural, accurate translation. If the source is German, also explain important vocabulary briefly in Bengali and provide a simple Bengali-script pronunciation guide when useful.`,
    write: "Help the user write or improve text in German or Bengali based on the input. Correct grammar, preserve the intended meaning, and explain important corrections in Bengali. If the user asks for a new text, draft it at an appropriate beginner-friendly level.",
    ask: "Answer the user's question clearly in Bengali, using German examples where useful. Keep explanations beginner-friendly and include correct German spelling."
  };
  const instruction = modeInstructions[mode] || modeInstructions.translate;
  const prompt = `You are a careful German-Bengali language tutor for a beginner learner. ${instruction}\n\nUser text:\n${text.trim()}`;

  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.35, maxOutputTokens: 1800 }
      })
    });
    const payload = await response.json();
    if (!response.ok) {
      const message = payload?.error?.message || "The AI provider returned an error.";
      return res.status(response.status === 429 ? 429 : 502).json({ error: message });
    }
    const result = (payload?.candidates?.[0]?.content?.parts || []).map(part => part.text || "").join("\n").trim();
    if (!result) return res.status(502).json({ error: "The AI provider returned an empty response." });
    return res.status(200).json({ result });
  } catch (error) {
    return res.status(502).json({ error: "Could not connect to the AI provider. Please try again." });
  }
}
