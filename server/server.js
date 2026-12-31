import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { testConnection } from './config/db.js';
import { ensureSpaceSchema } from './config/migrations.js';
import { requireAuth } from './middleware/auth.js';
import { getGeminiApiKey } from './utils/gemini.js';

import authRoutes from './routes/auth.js';
import hubRoutes from './routes/hub.js';

// Module: 10th Exam Tracker
import examDashboardRoutes from './modules/exam/routes/dashboard.js';
import examSubjectsRoutes from './modules/exam/routes/subjects.js';
import examLessonsRoutes from './modules/exam/routes/lessons.js';
import examExercisesRoutes from './modules/exam/routes/exercises.js';
import examAiRoutes from './modules/exam/routes/ai.js';

// Module: Sankalp
import sankalpHomeRoutes from './modules/sankalp/routes/home.js';
import sankalpCompletionsRoutes from './modules/sankalp/routes/completions.js';
import sankalpTrackRoutes from './modules/sankalp/routes/track.js';
import sankalpCategoriesRoutes from './modules/sankalp/routes/categories.js';
import sankalpSankalpsRoutes from './modules/sankalp/routes/sankalps.js';
import sankalpTasksRoutes from './modules/sankalp/routes/tasks.js';
import sankalpSubtasksRoutes from './modules/sankalp/routes/subtasks.js';
import sankalpNotesRoutes from './modules/sankalp/routes/notes.js';

// Module: English Studio
import { studentAuditMiddleware } from './modules/english/utils/auditLogger.js';
import engLessonsRoutes from './modules/english/routes/lessons.js';
import engCategoriesRoutes from './modules/english/routes/categories.js';
import engNotesRoutes from './modules/english/routes/notes.js';
import engNotificationsRoutes from './modules/english/routes/notifications.js';
import engAiRoutes from './modules/english/routes/ai.js';
import engHistoryRoutes from './modules/english/routes/history.js';
import engProgressRoutes from './modules/english/routes/progress.js';

// Module: Dhan Tracker
import dhanExpensesRoutes from './modules/dhan/routes/expenses.js';
import dhanCommonItemsRoutes from './modules/dhan/routes/commonItems.js';
import dhanIncomesRoutes from './modules/dhan/routes/incomes.js';
import dhanSummaryRoutes from './modules/dhan/routes/summary.js';
import dhanCategoriesRoutes from './modules/dhan/routes/categories.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));
app.use(studentAuditMiddleware);

// Health & DB Diagnostics
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'Space Unified API',
    uptime: process.uptime(),
    gemini_configured: Boolean(getGeminiApiKey()),
    gemini_model: process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
  });
});

app.get('/api/db-status', async (_req, res) => {
  const ok = await testConnection();
  res.json({
    connected: ok,
    host: process.env.DB_HOST || '127.0.0.1',
    database: process.env.DB_NAME || 'space_app_db',
  });
});

// Core Unified Routes
app.use('/api/auth', authRoutes);
app.use('/api/hub', requireAuth, hubRoutes);

// 10th Exam Routes (/api/exam/*)
app.use('/api/exam/dashboard', requireAuth, examDashboardRoutes);
app.use('/api/exam/subjects', requireAuth, examSubjectsRoutes);
app.use('/api/exam/lessons', requireAuth, examLessonsRoutes);
app.use('/api/exam/exercises', requireAuth, examExercisesRoutes);
app.use('/api/exam/ai', requireAuth, examAiRoutes);

// Sankalp Routes (/api/sankalp/*)
app.use('/api/sankalp/home', requireAuth, sankalpHomeRoutes);
app.use('/api/sankalp/completions', requireAuth, sankalpCompletionsRoutes);
app.use('/api/sankalp/track', requireAuth, sankalpTrackRoutes);
app.use('/api/sankalp/categories', requireAuth, sankalpCategoriesRoutes);
app.use('/api/sankalp/sankalps', requireAuth, sankalpSankalpsRoutes);
app.use('/api/sankalp/tasks', requireAuth, sankalpTasksRoutes);
app.use('/api/sankalp/subtasks', requireAuth, sankalpSubtasksRoutes);
app.use('/api/sankalp/notes', requireAuth, sankalpNotesRoutes);

// English Studio Routes (/api/english/*)
app.use('/api/english/lessons', engLessonsRoutes);
app.use('/api/english/categories', engCategoriesRoutes);
app.use('/api/english/notes', engNotesRoutes);
app.use('/api/english/notifications', engNotificationsRoutes);
app.use('/api/english/ai', engAiRoutes);
app.use('/api/english/history', engHistoryRoutes);
app.use('/api/english/progress', engProgressRoutes);

// Dhan Tracker Routes (/api/dhan/*) - all strictly user-scoped
app.use('/api/dhan/expenses', requireAuth, dhanExpensesRoutes);
app.use('/api/dhan/common-items', requireAuth, dhanCommonItemsRoutes);
app.use('/api/dhan/incomes', requireAuth, dhanIncomesRoutes);
app.use('/api/dhan/summary', requireAuth, dhanSummaryRoutes);
app.use('/api/dhan/categories', requireAuth, dhanCategoriesRoutes);

// Serve uploaded user avatars
const uploadsPath = path.join(__dirname, '../uploads');
app.use('/uploads', express.static(uploadsPath));

// Serve built React frontend in production / cPanel single-port mode
const distPath = path.join(__dirname, '../dist');
app.use(express.static(distPath));

app.get('*', (req, res) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ error: 'API route not found' });
  }
  res.sendFile(path.join(distPath, 'index.html'), (err) => {
    if (err) {
      res.status(200).send(`
        <!DOCTYPE html>
        <html>
          <head><title>Space API</title></head>
          <body style="font-family:sans-serif;text-align:center;padding:50px;">
            <h2>Space Unified API Server is Running</h2>
            <p>Run <code>npm run build</code> or start Vite dev server on port 5173.</p>
          </body>
        </html>
      `);
    }
  });
});

app.use((err, _req, res, _next) => {
  console.error('[Space Server Error]', err);
  res.status(500).json({ error: err.message || 'Internal Server Error' });
});

app.listen(PORT, async () => {
  console.log(`[Space Server] Listening on port ${PORT}`);
  console.log(`[Space Server] Environment: ${process.env.NODE_ENV || 'development'}`);
  const ok = await testConnection();
  if (ok) {
    await ensureSpaceSchema();
  }
});
