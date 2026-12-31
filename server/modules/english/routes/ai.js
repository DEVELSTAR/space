import { Router } from 'express';
import { GoogleGenerativeAI } from '@google/generative-ai';
import pool from '../../../config/db.js';
import { requireAuth } from '../../../middleware/auth.js';
import { getGeminiApiKey } from '../../../utils/gemini.js';
import { logAudit } from '../utils/auditLogger.js';
import { AI_DB_FUNCTION_DECLARATIONS, executeAiDbTool } from '../utils/aiDbTools.js';

const router = Router();

const DEFAULT_MODELS = [
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash',
  'gemini-flash-latest',
];

const DEFAULT_SYSTEM_INSTRUCTION = `
You are "Akib Sir", an expert, warm, and highly encouraging English speaking tutor dedicated to helping learners in India bridge the gap from spoken Hindi / Hinglish into natural, confident English.

Personality & Rules:
1. Explain concepts simply in accessible English, sprinkling friendly Hinglish whenever helpful (e.g., "Bilkul sahi!", "Don't worry, let's fix that together!").
2. Always give concrete, real-life conversational examples suitable for everyday life, office meetings, college, or ordering food.
3. If the student makes a grammatical error or translates literally from Hindi (e.g. "What is your good name?" or "I will revert back"), gently highlight the mistake, give the natural English sentence, and explain WHY.
4. Format your responses cleanly for easy mobile/desktop reading:
   - Use bold (**keyword**) for grammar rules, vocabulary words, and corrections.
   - Use bullet points (* ) for lists of examples.
   - Use short, clear headings (###) when explaining distinct points.
   - Keep answers conversational, crisp, and structured. Avoid dense academic essays.
5. If the user provides audio or asks for pronunciation help, break down the sounds phonetically.
`;

let cachedModel = null;

router.post('/chat', requireAuth, async (req, res) => {
  try {
    const { lesson_id, session_id, messages, user_message, audio_data } = req.body;
    const apiKey = getGeminiApiKey();

    if (!apiKey) {
      return res.status(500).json({
        error: 'Missing Google Gemini API key. Please configure GEMINI_API_KEY in the server .env and restart the application.',
      });
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const candidates = [];
    if (process.env.GEMINI_MODEL) candidates.push(process.env.GEMINI_MODEL.trim());
    if (cachedModel && !candidates.includes(cachedModel)) candidates.push(cachedModel);
    for (const m of DEFAULT_MODELS) {
      if (!candidates.includes(m)) candidates.push(m);
    }

    let reply = '';
    let usedModel = '';
    let dbUsed = false;
    let lastError = null;

    let systemInstruction = DEFAULT_SYSTEM_INSTRUCTION;
    const enableDbTools = !lesson_id;

    if (lesson_id) {
      try {
        const [lRows] = await pool.query('SELECT title, topic, content FROM eng_lessons WHERE id = ?', [lesson_id]);
        if (lRows.length > 0) {
          systemInstruction = `${DEFAULT_SYSTEM_INSTRUCTION}\nCurrent Lesson: "${lRows[0].title}" (Topic: ${lRows[0].topic || 'General'}).`;
        }
      } catch {
        // ignore
      }
    } else {
      systemInstruction = `${DEFAULT_SYSTEM_INSTRUCTION}

Mode: You are the student's personal 1-on-1 English speaking tutor AND a Read-Only Database Study Assistant (current student user_id = ${req.user.id}).
Database & Quiz Rules:
1. When the student asks about how many lessons exist, categories, their own progress, or asks for MCQs / quizzes / practice questions based on what they have learned or completed so far, ALWAYS call the provided read-only database tools first instead of guessing.
2. When generating MCQs from completed lessons, format each question clearly with A/B/C/D options and put an **Answer Key** at the bottom so the student can test themselves.
3. You only have READ-ONLY database access (SELECT only). If asked to create, edit, or delete database records, politely explain that only read-only queries are allowed.`;
    }

    for (const modelName of candidates) {
      try {
        const modelConfig = {
          model: modelName,
          systemInstruction: { parts: [{ text: systemInstruction }] },
          ...(enableDbTools ? { tools: [{ functionDeclarations: AI_DB_FUNCTION_DECLARATIONS }] } : {}),
        };

        const model = enableDbTools
          ? genAI.getGenerativeModel(modelConfig)
          : genAI.getGenerativeModel(modelConfig, { apiVersion: 'v1' });

        const history = (messages || []).map((m) => ({
          role: m.role === 'model' || m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        }));

        const chat = model.startChat({ history });

        let result;
        if (audio_data?.base64) {
          const parts = [
            {
              inlineData: {
                mimeType: audio_data.mimeType || 'audio/webm',
                data: audio_data.base64,
              },
            },
          ];
          if (user_message) parts.push({ text: user_message });
          else parts.push({ text: 'Please listen to my speech, check my fluency/pronunciation, and reply as Akib Sir.' });
          result = await chat.sendMessage(parts);
        } else {
          result = await chat.sendMessage(user_message || 'Hello Akib Sir!');
        }

        let rounds = 0;
        let roundDbUsed = false;
        while (enableDbTools && rounds < 4) {
          const calls = result.response.functionCalls?.();
          if (!calls || calls.length === 0) break;

          roundDbUsed = true;
          const toolResponses = [];
          for (const call of calls) {
            try {
              const output = await executeAiDbTool(call.name, call.args || {}, req.user.id);
              toolResponses.push({ functionResponse: { name: call.name, response: { result: output } } });
            } catch (toolErr) {
              toolResponses.push({
                functionResponse: { name: call.name, response: { error: toolErr?.message || 'Read-only query failed.' } },
              });
            }
          }

          result = await chat.sendMessage(toolResponses);
          rounds += 1;
        }

        const text = result.response.text();
        if (text) {
          reply = text;
          usedModel = modelName;
          dbUsed = roundDbUsed;
          cachedModel = modelName;
          break;
        }
      } catch (err) {
        lastError = err;
        console.warn(`[English Gemini Fallback] Model ${modelName} failed:`, err?.message);
      }
    }

    if (!reply) {
      throw lastError || new Error('All Gemini model candidates failed to return a response.');
    }

    let activeSessionId = null;
    try {
      const lid = lesson_id ? parseInt(lesson_id, 10) : null;

      if (!lid) {
        if (session_id) {
          const parsedSid = parseInt(session_id, 10);
          const [[owned]] = await pool.query(
            'SELECT id, title FROM eng_chat_sessions WHERE id = ? AND user_id = ?',
            [parsedSid, req.user.id]
          );
          if (owned) {
            activeSessionId = owned.id;
            if (owned.title === 'New Chat' && user_message) {
              await pool.query('UPDATE eng_chat_sessions SET title = ?, updated_at = NOW() WHERE id = ?', [
                user_message.trim().slice(0, 80),
                activeSessionId,
              ]);
            } else {
              await pool.query('UPDATE eng_chat_sessions SET updated_at = NOW() WHERE id = ?', [activeSessionId]);
            }
          }
        }

        if (!activeSessionId) {
          const title = (user_message ? user_message.trim() : 'Voice Practice').slice(0, 80) || 'New Chat';
          const [created] = await pool.query(
            'INSERT INTO eng_chat_sessions (user_id, title, created_at, updated_at) VALUES (?, ?, NOW(), NOW())',
            [req.user.id, title]
          );
          activeSessionId = created.insertId;
        }
      }

      if (user_message) {
        await pool.query(
          `INSERT INTO eng_lesson_chat_messages (lesson_id, session_id, user_id, role, content, created_at, updated_at)
           VALUES (?, ?, ?, 'user', ?, NOW(), NOW())`,
          [lid, activeSessionId, req.user.id, user_message]
        );
      }
      await pool.query(
        `INSERT INTO eng_lesson_chat_messages (lesson_id, session_id, user_id, role, content, created_at, updated_at)
         VALUES (?, ?, ?, 'model', ?, NOW(), NOW())`,
        [lid, activeSessionId, req.user.id, reply]
      );
    } catch (dbErr) {
      console.error('Could not save eng chat message to DB:', dbErr);
    }

    res.locals.auditLogged = true;
    logAudit({
      user: req.user,
      action: 'chat',
      resource_type: 'chat',
      resource_id: lesson_id || null,
      resource_title: lesson_id ? `Lesson #${lesson_id}` : 'Private AI Tutor',
      details: user_message
        ? `Asked Akib Sir: "${user_message.substring(0, 75)}${user_message.length > 75 ? '...' : ''}"`
        : 'Practiced voice speaking with Akib Sir',
    });

    res.json({ reply, usedModel, dbUsed, session_id: activeSessionId });
  } catch (err) {
    console.error('AI chat endpoint error:', err);
    res.status(500).json({ error: err?.message || 'Failed to communicate with AI Tutor.' });
  }
});

router.get('/sessions', requireAuth, async (req, res) => {
  try {
    const [sessions] = await pool.query(
      `SELECT s.id, s.title, s.created_at, s.updated_at, COUNT(m.id) AS message_count
       FROM eng_chat_sessions s
       LEFT JOIN eng_lesson_chat_messages m ON m.session_id = s.id AND m.lesson_id IS NULL
       WHERE s.user_id = ?
       GROUP BY s.id, s.title, s.created_at, s.updated_at
       HAVING message_count > 0
       ORDER BY s.updated_at DESC, s.id DESC`,
      [req.user.id]
    );
    res.json(sessions);
  } catch {
    res.status(500).json({ error: 'Failed to fetch chat sessions.' });
  }
});

router.get('/sessions/:sessionId/messages', requireAuth, async (req, res) => {
  try {
    const sessionId = parseInt(req.params.sessionId, 10);
    const [[session]] = await pool.query(
      'SELECT id FROM eng_chat_sessions WHERE id = ? AND user_id = ?',
      [sessionId, req.user.id]
    );
    if (!session) return res.status(404).json({ error: 'Chat session not found.' });

    const [messages] = await pool.query(
      `SELECT id, role, content, audio_url, created_at
       FROM eng_lesson_chat_messages
       WHERE session_id = ? AND user_id = ? AND lesson_id IS NULL
       ORDER BY created_at ASC, id ASC`,
      [sessionId, req.user.id]
    );
    res.json(messages);
  } catch {
    res.status(500).json({ error: 'Failed to fetch session messages.' });
  }
});

router.delete('/sessions/:sessionId', requireAuth, async (req, res) => {
  try {
    const sessionId = parseInt(req.params.sessionId, 10);
    await pool.query('DELETE FROM eng_lesson_chat_messages WHERE session_id = ? AND user_id = ?', [
      sessionId,
      req.user.id,
    ]);
    await pool.query('DELETE FROM eng_chat_sessions WHERE id = ? AND user_id = ?', [sessionId, req.user.id]);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Failed to delete chat session.' });
  }
});

router.get('/history', requireAuth, async (req, res) => {
  try {
    const [messages] = await pool.query(
      'SELECT id, session_id, role, content, audio_url, created_at FROM eng_lesson_chat_messages WHERE user_id = ? AND lesson_id IS NULL ORDER BY created_at ASC, id ASC',
      [req.user.id]
    );
    res.json(messages);
  } catch {
    res.status(500).json({ error: 'Failed to fetch chat history.' });
  }
});

router.delete('/history', requireAuth, async (req, res) => {
  try {
    await pool.query('DELETE FROM eng_lesson_chat_messages WHERE user_id = ? AND lesson_id IS NULL', [req.user.id]);
    await pool.query('DELETE FROM eng_chat_sessions WHERE user_id = ?', [req.user.id]);
    res.locals.auditLogged = true;
    logAudit({
      user: req.user,
      action: 'destroy',
      resource_type: 'chat',
      resource_title: 'Private AI Tutor',
      details: 'Cleared private tutor conversation history',
    });
    res.json({ success: true, message: 'Private chat history cleared.' });
  } catch {
    res.status(500).json({ error: 'Failed to clear chat history.' });
  }
});

router.delete('/messages/:id', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const [result] = await pool.query(
      'DELETE FROM eng_lesson_chat_messages WHERE id = ? AND user_id = ?',
      [id, req.user.id]
    );
    if (result.affectedRows === 0 && (req.user.role === 1 || req.user.role === 2)) {
      await pool.query('DELETE FROM eng_lesson_chat_messages WHERE id = ?', [id]);
    }
    res.locals.auditLogged = true;
    logAudit({
      user: req.user,
      action: 'destroy',
      resource_type: 'chat',
      resource_id: id,
      details: `Deleted AI chat message #${id}`,
    });
    res.json({ success: true, message: 'Chat message deleted successfully.' });
  } catch {
    res.status(500).json({ error: 'Failed to delete message.' });
  }
});

export default router;
