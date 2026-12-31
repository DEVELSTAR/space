import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Target, BookOpen, Ban, CheckCircle2, Pencil } from 'lucide-react';
import { api, COLOR_MAP } from '../lib/api';
import type { DashboardSummary } from '../types';

export default function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editingTargetDate, setEditingTargetDate] = useState(false);
  const [targetDateInput, setTargetDateInput] = useState('');
  const [savingTargetDate, setSavingTargetDate] = useState(false);

  async function loadSummary() {
    const data = await api.getSummary();
    setSummary(data);
    setTargetDateInput(data.settings.target_completion_date);
  }

  useEffect(() => {
    loadSummary()
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  async function handleSaveTargetDate(e: React.FormEvent) {
    e.preventDefault();
    if (!targetDateInput) return;
    setSavingTargetDate(true);
    try {
      await api.updateTargetDate(targetDateInput);
      await loadSummary();
      setEditingTargetDate(false);
    } catch (err: any) {
      alert(err.message || 'Failed to update target date');
    } finally {
      setSavingTargetDate(false);
    }
  }

  if (loading) return <div className="text-slate-500 py-12 text-center">Loading dashboard...</div>;
  if (error || !summary) {
    return (
      <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-5">
        <p className="font-semibold">Database not connected</p>
        <p className="text-sm mt-1">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Welcome, {summary.settings.student_name}!
          </h2>
          <p className="text-sm text-slate-500">
            Self-Study Dashboard · Target: {summary.settings.target_completion_date}
          </p>
        </div>

        {editingTargetDate ? (
          <form onSubmit={handleSaveTargetDate} className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl p-1.5 shadow-sm">
            <input
              type="date"
              required
              value={targetDateInput}
              onChange={(e) => setTargetDateInput(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm"
            />
            <button
              type="submit"
              disabled={savingTargetDate}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-50"
            >
              {savingTargetDate ? 'Saving...' : 'Save'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingTargetDate(false);
                setTargetDateInput(summary.settings.target_completion_date);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold"
            >
              Cancel
            </button>
          </form>
        ) : (
          <button
            onClick={() => {
              setTargetDateInput(summary.settings.target_completion_date);
              setEditingTargetDate(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold shadow-sm self-start sm:self-auto"
          >
            <Calendar className="w-4 h-4 text-indigo-600" />
            Set Target Date
          </button>
        )}
      </div>

      {/* Top KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Target Date</span>
            <button
              type="button"
              onClick={() => {
                setTargetDateInput(summary.settings.target_completion_date);
                setEditingTargetDate(true);
              }}
              className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800 normal-case font-semibold"
              title="Edit Target Date"
            >
              <Pencil className="w-3.5 h-3.5" /> Edit
            </button>
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-2">
            {summary.days_left_to_target} <span className="text-base font-medium text-slate-500">days left</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">Target date: {summary.settings.target_completion_date}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Overall Progress</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-extrabold text-emerald-600 mt-2">{summary.overall_percent}%</div>
          <p className="text-xs text-slate-500 mt-1">
            {summary.active_done} / {summary.active_total} active questions done
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Daily Pace</span>
            <Target className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-2">
            {summary.done_today} <span className="text-base font-medium text-slate-500">/ {summary.daily_target}</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {summary.left_today === 0 ? 'Goal hit for today!' : `${summary.left_today} more to hit today's target`}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Active vs Skipped</span>
            <Ban className="w-4 h-4 text-slate-500" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-2">
            {summary.active_lessons} <span className="text-base font-medium text-slate-500">lessons</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {summary.skipped_lessons} skipped ({summary.skipped_total} Qs excluded)
          </p>
        </div>
      </div>

      {/* Subject Cards */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-indigo-600" />
            Subjects Progress
          </h3>
          <Link to="/exam/subjects" className="text-sm font-semibold text-indigo-600 hover:underline">
            Manage Subjects & Chapters →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {summary.subjects.map((sub) => {
            const colors = COLOR_MAP[sub.color] || COLOR_MAP.indigo;
            const isSkipped = sub.status === 'skipped';
            return (
              <Link
                key={sub.id}
                to="/exam/subjects"
                className={`block bg-white border rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow ${
                  isSkipped ? 'border-slate-200 opacity-65' : 'border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${colors.light} ${colors.text}`}>
                    {sub.name}
                  </span>
                  {isSkipped ? (
                    <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                      Skipped
                    </span>
                  ) : (
                    <span className="text-lg font-extrabold text-slate-900">{sub.percent}%</span>
                  )}
                </div>

                <div className="mt-4 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${isSkipped ? 'bg-slate-400' : colors.bar}`}
                    style={{ width: `${sub.percent}%` }}
                  />
                </div>

                <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    <strong className="text-slate-700">{sub.active_done}</strong> / {sub.active_total} Qs done
                  </span>
                  <span>
                    {sub.active_lessons} active · {sub.skipped_lessons} skipped
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
