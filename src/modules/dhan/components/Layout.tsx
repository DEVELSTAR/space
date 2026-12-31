import { ReactNode, useEffect, useState, useCallback } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { LayoutDashboard, History, Wallet, IndianRupee, BarChart3 } from 'lucide-react';
import { api } from '../lib/api';
import type { SummaryData } from '../types';

const navItems = [
  { to: '/dhan', label: 'Dashboard', hint: 'Quick log & today', icon: LayoutDashboard },
  { to: '/dhan/history', label: 'All Expenses', hint: 'Filter & manage', icon: History },
  { to: '/dhan/analytics', label: 'Analytics', hint: 'Spending spikes', icon: BarChart3 },
  { to: '/dhan/income', label: 'Income', hint: 'Salary & net balance', icon: Wallet },
];

const getLocalToday = () => {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
};

export default function Layout({ children }: { children: ReactNode }) {
  const [summary, setSummary] = useState<SummaryData | null>(null);

  const loadSummary = useCallback(async () => {
    try {
      const today = getLocalToday();
      const data = await api.getSummary(today, today.slice(0, 7));
      setSummary(data);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    const handler = () => {
      loadSummary();
    };
    window.addEventListener('dhan:summary-refresh', handler);
    return () => window.removeEventListener('dhan:summary-refresh', handler);
  }, [loadSummary]);

  const formatINR = (val: number) => `₹${val.toLocaleString('en-IN')}`;

  return (
    <div className="sankalp-themed min-h-[calc(100vh-3.5rem)] flex flex-col md:flex-row">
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
          to="/dhan"
          className="px-4 lg:px-5 h-16 flex items-center justify-center lg:justify-start gap-3 border-b"
          style={{ borderColor: 'var(--border-soft)' }}
        >
          <div
            className="w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 shadow-sm"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <IndianRupee className="w-5 h-5" />
          </div>
          <div className="hidden lg:block min-w-0">
            <span className="font-display font-bold tracking-tight text-lg block leading-none">
              Dhan Tracker
            </span>
            <span className="text-[11px] muted-text font-medium mt-1 block">
              Expenses &amp; Income
            </span>
          </div>
        </Link>

        <nav className="flex-1 p-3 lg:p-4 space-y-1.5 overflow-y-auto">
          {navItems.map(({ to, label, hint, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/dhan'}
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
          ))}
        </nav>

        {/* Live Summary Stats in Left Rail */}
        {summary && (
          <div className="hidden lg:block p-4 border-t space-y-2" style={{ borderColor: 'var(--border-soft)' }}>
            <div className="grid grid-cols-2 gap-2">
              <div
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)' }}
              >
                <span className="text-[10px] muted-text block">Today</span>
                <span className="text-xs font-bold font-mono">{formatINR(summary.todayExpense)}</span>
              </div>
              <div
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)' }}
              >
                <span className="text-[10px] muted-text block">Month</span>
                <span className="text-xs font-bold font-mono text-rose-500">{formatINR(summary.monthExpense)}</span>
              </div>
              <div
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--border-soft)' }}
              >
                <span className="text-[10px] block" style={{ color: 'var(--accent)' }}>Income</span>
                <span className="text-xs font-bold font-mono" style={{ color: 'var(--accent)' }}>
                  {formatINR(summary.totalIncome)}
                </span>
              </div>
              <div
                className="rounded-xl border px-2.5 py-2"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)' }}
              >
                <span className="text-[10px] muted-text block">Balance</span>
                <span className={`text-xs font-bold font-mono ${summary.netBalance < 0 ? 'text-rose-500' : ''}`}>
                  {formatINR(summary.netBalance)}
                </span>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* Mobile Compact Header with Summary Chips */}
      <header
        className="md:hidden sticky top-14 z-30 border-b px-4 py-2 backdrop-blur-md space-y-2"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-surface) 90%, transparent)',
          borderColor: 'var(--border-soft)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <Link to="/dhan" className="flex items-center gap-2">
            <div
              className="w-7 h-7 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <IndianRupee className="w-3.5 h-3.5" />
            </div>
            <span className="font-display font-bold text-sm tracking-tight">Dhan Tracker</span>
          </Link>
          {summary && (
            <span className="text-xs font-mono font-bold" style={{ color: 'var(--accent)' }}>
              Bal: {formatINR(summary.netBalance)}
            </span>
          )}
        </div>

        {summary && (
          <div className="flex items-center gap-1.5 overflow-x-auto text-[11px]">
            <span
              className="px-2 py-0.5 rounded-lg border shrink-0"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)' }}
            >
              Today: <strong className="font-mono">{formatINR(summary.todayExpense)}</strong>
            </span>
            <span
              className="px-2 py-0.5 rounded-lg border shrink-0"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)' }}
            >
              Month: <strong className="font-mono text-rose-500">{formatINR(summary.monthExpense)}</strong>
            </span>
            <span
              className="px-2 py-0.5 rounded-lg border shrink-0"
              style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--border-soft)', color: 'var(--accent)' }}
            >
              Income: <strong className="font-mono">{formatINR(summary.totalIncome)}</strong>
            </span>
          </div>
        )}
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 min-w-0 pb-24 md:pb-10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-6">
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
        <div className="grid grid-cols-4 gap-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/dhan'}
              className="flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[11px] font-semibold transition-all"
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
