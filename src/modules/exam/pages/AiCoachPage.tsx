import { useState } from 'react';
import { Sparkles, Send } from 'lucide-react';
import { marked } from 'marked';
import { api } from '../lib/api';

const QUICK_PROMPTS = [
  'Which chapters usually carry the highest exam weightage and should be prioritized first?',
  'Explain a difficult topic step-by-step in simple language with examples.',
  'Give me 5 important practice questions (MCQ, VSA, SA) with short answers.',
  'How should I divide my daily study hours across my active subjects?',
];

export default function AiCoachPage() {
  const [subject, setSubject] = useState('Science');
  const [lesson, setLesson] = useState('');
  const [prompt, setPrompt] = useState('');
  const [reply, setReply] = useState('');
  const [modelUsed, setModelUsed] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleAsk(textToSend?: string) {
    const finalPrompt = (textToSend ?? prompt).trim();
    if (!finalPrompt) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.askAiCoach({
        prompt: finalPrompt,
        subject: subject || undefined,
        lesson: lesson || undefined,
      });
      setReply(res.reply);
      setModelUsed(res.model);
    } catch (e: any) {
      setError(e.message || 'Failed to reach Gemini AI');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Sparkles className="w-6 h-6 text-indigo-600" />
          AI Study Coach (Gemini)
        </h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Uses Gemini AI for study doubts, quick revision notes, and exam preparation strategy.
        </p>
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((qp) => (
          <button
            key={qp}
            onClick={() => {
              setPrompt(qp);
              handleAsk(qp);
            }}
            className="text-xs text-left px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50 text-slate-700 transition-colors"
          >
            {qp}
          </button>
        ))}
      </div>

      {/* Input Box */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Subject Context</label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
            >
              <option value="">General (All Subjects)</option>
              <option value="Math">Math</option>
              <option value="Science">Science</option>
              <option value="Social Science">Social Science</option>
              <option value="Hindi">Hindi</option>
              <option value="English">English</option>
              <option value="Drawing">Drawing</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Chapter / Topic (Optional)</label>
            <input
              type="text"
              placeholder="e.g. Ch 1 Real Numbers or Acids & Bases"
              value={lesson}
              onChange={(e) => setLesson(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
            />
          </div>
        </div>

        <textarea
          rows={3}
          placeholder="Ask any study doubt, request quick revision notes, or ask which chapters to prioritize..."
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />

        <div className="flex justify-end">
          <button
            disabled={loading || !prompt.trim()}
            onClick={() => handleAsk()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {loading ? 'Thinking...' : 'Ask AI Coach'}
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-4 text-sm">
          {error}
        </div>
      )}

      {reply && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">AI Coach Response</span>
            {modelUsed && <span className="text-xs text-slate-400">Model: {modelUsed}</span>}
          </div>
          <div
            className="prose prose-sm max-w-none text-slate-800"
            dangerouslySetInnerHTML={{ __html: marked.parse(reply) as string }}
          />
        </div>
      )}
    </div>
  );
}
