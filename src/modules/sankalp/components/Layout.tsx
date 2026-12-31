import React from 'react';
import { NavLink } from 'react-router-dom';
import { BarChart3, CheckCircle2, FileText, Flame, FolderTree } from 'lucide-react';
import { formatReadableDate, getTodayStr } from '../lib/date';

const navItems = [
  { to: '/sankalp', label: 'Today', hint: 'Daily checklist', icon: CheckCircle2 },
  { to: '/sankalp/track', label: 'Track', hint: 'Streaks & trends', icon: BarChart3 },
  { to: '/sankalp/sankalps', label: 'Sankalps', hint: 'Habits & tasks', icon: Flame },
  { to: '/sankalp/notes', label: 'Notes', hint: 'Rich notebook', icon: FileText },
  { to: '/sankalp/categories', label: 'Categories', hint: 'Note folders', icon: FolderTree },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const todayLabel = formatReadableDate(getTodayStr());

  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex flex-col md:flex-row">
      {/* Desktop / Tablet Left Navigation Rail */}
      <aside
        className="hidden md:flex md:flex-col md:w-20 lg:w-64 shrink-0 border-r md:sticky md:top-14 md:h-[calc(100vh-3.5rem)] transition-colors duration-300 z-30"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-surface) 92%, transparent)',
          borderColor: 'var(--border-soft)',
          backdropFilter: 'blur(14px)',
        }}
      >
        <div
          className="px-4 lg:px-5 h-16 flex items-center justify-center lg:justify-start gap-3 border-b"
          style={{ borderColor: 'var(--border-soft)' }}
        >
          <div
            className="w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 shadow-sm"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <Flame className="w-5 h-5" />
          </div>
          <div className="hidden lg:block min-w-0">
            <span className="font-display font-bold tracking-tight text-lg block leading-none">
              Sankalp
            </span>
            <span className="text-[11px] muted-text font-medium mt-1 block">
              {todayLabel}
            </span>
          </div>
        </div>

        <nav className="flex-1 p-3 lg:p-4 space-y-1.5 overflow-y-auto">
          {navItems.map(({ to, label, hint, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/sankalp'}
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
                    <span className="block text-[11px] muted-text truncate mt-0.5">
                      {hint}
                    </span>
                  </div>
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Main Content Workspace */}
      <main className="flex-1 min-w-0 pb-24 md:pb-10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-8">
          {children}
        </div>
      </main>

      {/* Mobile Floating Bottom Nav */}
      <nav
        className="md:hidden fixed bottom-3 inset-x-4 z-30 backdrop-blur-xl border rounded-2xl shadow-xl px-2 py-1.5"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-surface) 94%, transparent)',
          borderColor: 'var(--border-soft)',
        }}
      >
        <div className="grid grid-cols-5 gap-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/sankalp'}
              className="flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-semibold transition-all"
              style={({ isActive }) =>
                isActive
                  ? { backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
