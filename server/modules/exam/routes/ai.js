import { Router } from 'express';
import { getGeminiApiKey } from '../../../utils/gemini.js';

const DEFAULT_MODELS = [
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash',
  'gemini-flash-latest',
];

const SYSTEM_INSTRUCTION = `
You are an encouraging, practical Study Coach helping a self-study student prepare effectively for their exams.
Rules:
1. Keep explanations simple, clear, and exam-focused.
2. When asked about chapter selection or prioritization, give smart high-yield advice based on typical exam weightage.
3. Format answers cleanly with bold headings and short bullet points so the student can revise fast.
`;

const router = Router();

// POST /api/exam/ai/study-helper
router.post('/study-helper', async (req, res) => {
  try {
    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Add it to your .env or cPanel Environment Variables.',
      });
    }

    const { prompt, subject, lesson, question_type } = req.body;
    if (!prompt || !prompt.trim()) {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    const contextLines = [];
    if (subject) contextLines.push(`Subject: ${subject}`);
    if (lesson) contextLines.push(`Lesson/Chapter: ${lesson}`);
    if (question_type) contextLines.push(`Question Type: ${question_type}`);

    const fullPrompt = contextLines.length > 0
      ? `[Study Context: ${contextLines.join(' | ')}]\n\nStudent Question: ${prompt.trim()}`
      : prompt.trim();

    const preferredModel = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
    const modelsToTry = [preferredModel, ...DEFAULT_MODELS.filter((m) => m !== preferredModel)];

    let lastError = null;
    for (const modelName of modelsToTry) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
            contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
          }),
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data?.error?.message || `HTTP ${response.status}`);
        }

        const reply = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
        if (!reply) throw new Error('Empty response from Gemini');
        return res.json({ reply, model: modelName });
      } catch (err) {
        lastError = err;
        console.warn(`[Exam Gemini] Model ${modelName} failed: ${err.message}`);
      }
    }

    res.status(502).json({ error: lastError?.message || 'All Gemini models failed' });
  } catch (err) {
    console.error('[POST /api/exam/ai/study-helper]', err);
    res.status(500).json({ error: 'AI study helper failed' });
  }
});

export default router;
