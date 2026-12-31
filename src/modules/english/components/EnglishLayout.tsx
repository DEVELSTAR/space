import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { BookOpen, Home, FileText, BarChart3, Trophy } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { api } from '../services/api';
import type { Category } from '../types/database';
import NotificationBell from './notifications/NotificationBell';

export default function EnglishLayout({ children }: { children: React.ReactNode }) {
  const { isStudent } = useAuth();
  const location = useLocation();
  const [userRank, setUserRank] = useState<number | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    if (!isStudent) {
      setUserRank(null);
      setCategories([]);
      return;
    }
    Promise.all([
      api.getLeaderboard().catch(() => null),
      api.getCategories().catch(() => []),
    ]).then(([lb, cats]) => {
      if (lb) setUserRank(lb.current_user_rank);
      if (Array.isArray(cats)) setCategories(cats);
    });
  }, [isStudent, location.pathname]);

  const activeCategorySlug = (() => {
    if (!location.pathname.startsWith('/english/lessons')) return null;
    const param = new URLSearchParams(location.search).get('category');
    if (param) return param;
    const daily = categories.find(
      (c) => c.slug === 'daily-classes' || c.name.toLowerCase().includes('daily')
    );
    return daily?.slug || null;
  })();

  const renderPrimaryLink = (
    to: string,
    label: string,
    hint: string,
    Icon: typeof Home,
    end = false
  ) => (
    <NavLink
      key={to}
      to={to}
      end={end}
      title={label}
      className="group relative flex items-center justify-center lg:justify-start gap-3 px-3 py-2.5 rounded-2xl transition-all"
      style={({ isActive }) =>
        isActive
          ? { backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }
          : { color: 'var(--text-muted)' }
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <span
              className="hidden lg:block absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full"
              style={{ backgroundColor: 'var(--accent)' }}
            />
          )}
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors"
            style={
              isActive
                ? { backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }
                : { backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }
            }
          >
            <Icon className="w-4 h-4" />
          </div>
          <div className="hidden lg:block min-w-0">
            <span
              className="block text-sm font-semibold leading-tight"
              style={{ color: isActive ? 'var(--accent)' : 'var(--text-main)' }}
            >
              {label}
            </span>
            <span className="block text-[11px] muted-text truncate mt-0.5">{hint}</span>
          </div>
        </>
      )}
    </NavLink>
  );

  return (
    <div className="english-theme min-h-[calc(100vh-3.5rem)] flex flex-col md:flex-row">
      {/* Desktop / Tablet Left Navigation Rail — Matching Sankalp */}
      <aside
        className="hidden md:flex md:flex-col md:w-20 lg:w-64 shrink-0 border-r md:sticky md:top-14 md:h-[calc(100vh-3.5rem)] transition-colors duration-300 z-30"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-surface) 92%, transparent)',
          borderColor: 'var(--border-soft)',
          backdropFilter: 'blur(14px)',
        }}
      >
        <Link
          to="/english"
          className="px-4 lg:px-5 h-16 flex items-center justify-center lg:justify-start gap-3 border-b"
          style={{ borderColor: 'var(--border-soft)' }}
        >
          <div
            className="w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 shadow-sm"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="hidden lg:block min-w-0">
            <span className="font-display font-bold tracking-tight text-lg block leading-none">
              English Studio
            </span>
            <span className="text-[11px] muted-text font-medium mt-1 block">
              FluentEdge &amp; AI Tutor
            </span>
          </div>
        </Link>

        {isStudent && (
          <nav className="flex-1 p-3 lg:p-4 space-y-1.5 overflow-y-auto">
            {renderPrimaryLink('/english', 'Home', 'Categories & progress', Home, true)}

            {/* Dynamic Lesson Categories in place of single Lessons tab */}
            <div className="pt-2 pb-1">
              <div className="hidden lg:block px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider muted-text">
                Categories
              </div>
              <div className="space-y-1">
                {categories.map((cat) => {
                  const isActive = activeCategorySlug === cat.slug;
                  const count = cat.lessons_count ?? 0;
                  return (
                    <Link
                      key={cat.id}
                      to={`/english/lessons?category=${cat.slug}`}
                      title={cat.name}
                      className="group relative flex items-center justify-center lg:justify-start gap-3 px-3 py-2 rounded-2xl transition-all"
                      style={
                        isActive
                          ? { backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }
                          : { color: 'var(--text-muted)' }
                      }
                    >
                      {isActive && (
                        <span
                          className="hidden lg:block absolute left-0 top-2 bottom-2 w-1 rounded-r-full"
                          style={{ backgroundColor: 'var(--accent)' }}
                        />
                      )}
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-base shrink-0 transition-colors"
                        style={
                          isActive
                            ? { backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }
                            : { backgroundColor: 'var(--bg-subtle)' }
                        }
                      >
                        <span>{cat.icon || '📚'}</span>
                      </div>
                      <div className="hidden lg:block min-w-0 flex-1">
                        <span
                          className="block text-sm font-semibold leading-tight truncate"
                          style={{ color: isActive ? 'var(--accent)' : 'var(--text-main)' }}
                        >
                          {cat.name}
                        </span>
                        <span className="block text-[11px] muted-text truncate mt-0.5">
                          {count} {count === 1 ? 'lesson' : 'lessons'}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>

            <div className="pt-1 space-y-1.5">
              {renderPrimaryLink('/english/notes', 'Notes', 'Shared & study notes', FileText)}
              {renderPrimaryLink('/english/leaderboard', 'Track', 'Leaderboard & charts', BarChart3)}
            </div>
          </nav>
        )}

        {isStudent && (
          <div className="p-3 lg:p-4 border-t" style={{ borderColor: 'var(--border-soft)' }}>
            <Link
              to="/english/leaderboard"
              title="Class Leaderboard"
              className="flex items-center justify-center lg:justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-all"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border-soft)',
                color: 'var(--accent)',
              }}
            >
              <span className="inline-flex items-center gap-2">
                <Trophy className="w-4 h-4 shrink-0" />
                <span className="hidden lg:inline">Class Rank</span>
              </span>
              <span className="hidden lg:inline font-mono tabular-nums">
                {userRank ? `#${userRank}` : '—'}
              </span>
            </Link>
          </div>
        )}
      </aside>

      {/* Mobile Compact Header */}
      <header
        className="md:hidden sticky top-14 z-30 border-b px-4 h-12 flex items-center justify-between backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-surface) 90%, transparent)',
          borderColor: 'var(--border-soft)',
        }}
      >
        <Link to="/english" className="flex items-center gap-2">
          <div
            className="w-7 h-7 rounded-xl flex items-center justify-center"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <BookOpen className="w-3.5 h-3.5" />
          </div>
          <span className="font-display font-bold text-sm tracking-tight">English Studio</span>
        </Link>

        {isStudent && (
          <div className="flex items-center gap-2">
            <Link
              to="/english/leaderboard"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-semibold border"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border-soft)',
                color: 'var(--accent)',
              }}
            >
              <Trophy className="w-3 h-3" />
              <span className="font-mono">{userRank ? `#${userRank}` : 'Rank'}</span>
            </Link>
            <NotificationBell />
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col pb-24 md:pb-8">
        {isStudent && (
          <div className="hidden md:flex items-center justify-end gap-2.5 px-6 lg:px-10 pt-4">
            <NotificationBell />
          </div>
        )}

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-5">
          {children}
        </main>
      </div>
    </div>
  );
}
