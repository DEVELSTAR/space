import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, BookOpen, GraduationCap, Wallet, ArrowUpRight, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getAuthToken } from '../services/authStorage';

interface HubSummary {
  today: string;
  sankalp: { active_count: number };
  english: { total_lessons: number; mastered_lessons: number };
  dhan: { today_expense: number; today_count: number; month_expense: number };
  exam: { total_questions: number; done_questions: number; percent: number };
}

export default function SpaceHubPage() {
  const { user, isAdmin } = useAuth();
  const [summary, setSummary] = useState<HubSummary | null>(null);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) return;
    fetch('/api/hub/summary', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setSummary(data);
      })
      .catch(() => {});
  }, []);

  const cards = [
    {
      id: 'sankalp',
      title: 'Sankalp',
      subtitle: 'Daily Discipline, Tasks & Notes',
      description: 'Check off daily tasks & subtasks, track streaks, and organize rich-text notes.',
      to: '/sankalp',
      icon: Flame,
      accent: 'from-indigo-600 to-blue-500',
      stat: summary ? `${summary.sankalp.active_count} active sankalps` : 'Daily checklist & streaks',
    },
    {
      id: 'english',
      title: 'English Studio',
      subtitle: 'FluentEdge Lessons & AI Tutor',
      description: 'Daily classes, spaced repetition reads, classroom discussion, notes & Akib Sir AI.',
      to: '/english',
      icon: BookOpen,
      accent: 'from-emerald-600 to-teal-500',
      stat: summary
        ? `${summary.english.mastered_lessons} / ${summary.english.total_lessons} lessons mastered`
        : 'Lessons, AI Tutor & Leaderboard',
    },
    {
      id: 'exam',
      title: 'Exam Planner',
      subtitle: 'Study Tracker & AI Coach',
      description: 'Track chapters, question counts, daily targets, and ask the Gemini Study Coach.',
      to: '/exam',
      icon: GraduationCap,
      accent: 'from-amber-500 to-orange-500',
      stat: summary
        ? `${summary.exam.percent}% complete (${summary.exam.done_questions}/${summary.exam.total_questions} Qs)`
        : 'Subjects, Chapters & AI Coach',
    },
    {
      id: 'dhan',
      title: 'Dhan Tracker',
      subtitle: 'Personal Expenses, Income & Charts',
      description: '1-tap common item logging, monthly balance, salary/income records, and spending spikes.',
      to: '/dhan',
      icon: Wallet,
      accent: 'from-cyan-600 to-sky-500',
      stat: summary
        ? `Today: ₹${summary.dhan.today_expense.toLocaleString('en-IN')} · Month: ₹${summary.dhan.month_expense.toLocaleString('en-IN')}`
        : 'Expenses, Income & Analytics',
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="accent-pill mb-2">All-in-One Workspace</span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Welcome back, {user?.name}
          </h1>
          <p className="text-sm muted-text mt-1">
            Choose a section below to pick up right where you left off.
          </p>
        </div>
        {isAdmin && (
          <Link
            to="/english/admin"
            className="ghost-btn px-4 py-2.5 text-xs inline-flex items-center gap-2 self-start sm:self-auto"
          >
            <Shield className="w-4 h-4 text-amber-500" />
            <span>Open English Admin Console</span>
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.id}
              to={card.to}
              className="surface-panel surface-card-interactive p-6 flex flex-col justify-between gap-5 group"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${card.accent} text-white flex items-center justify-center shadow-sm`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    <div>
                      <h2 className="font-display text-lg font-bold">{card.title}</h2>
                      <p className="text-xs muted-text">{card.subtitle}</p>
                    </div>
                  </div>
                  <span className="p-2 rounded-xl ghost-btn group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform">
                    <ArrowUpRight className="w-4 h-4" />
                  </span>
                </div>

                <p className="text-sm muted-text leading-relaxed">{card.description}</p>
              </div>

              <div
                className="pt-3 border-t flex items-center justify-between"
                style={{ borderColor: 'var(--border-soft)' }}
              >
                <span className="minimal-pill">{card.stat}</span>
                <span className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                  Open {card.title} →
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
