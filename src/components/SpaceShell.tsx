import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Sun,
  Moon,
  LogOut,
  Shield,
  Menu,
  X,
  ChevronRight,
  Trophy,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api as englishApi } from '../modules/english/services/api';
import NotificationBell from '../modules/english/components/notifications/NotificationBell';
import UserAvatar from './UserAvatar';

export default function SpaceShell({ children }: { children: React.ReactNode }) {
  const { user, isAdmin, isStudent, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userRank, setUserRank] = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isStudent) {
      setUserRank(null);
      return;
    }
    let active = true;
    englishApi
      .getLeaderboard()
      .then((lb) => {
        if (active && lb) setUserRank(lb.current_user_rank);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isStudent, pathname]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuOpen(false);
    }
    if (menuOpen) {
      document.addEventListener('mousedown', handleOutside);
      document.addEventListener('keydown', handleEscape);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Unified Minimal Top Navbar with Hamburger Menu */}
      <header
        className="sticky top-0 z-50 border-b backdrop-blur-md transition-colors duration-300"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-surface) 92%, transparent)',
          borderColor: 'var(--border-soft)',
        }}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          {/* Left: Brand */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center font-display font-bold text-sm shadow-sm"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              S
            </div>
            <span className="font-display font-bold text-base tracking-tight">Space</span>
          </Link>

          {/* Right: Board Rank + Notifications + Hamburger Menu */}
          <div className="flex items-center gap-2 relative" ref={menuRef}>
            {isStudent && (
              <>
                <Link
                  to="/english/leaderboard"
                  title="Class Leaderboard"
                  className="h-9 px-2.5 rounded-xl border inline-flex items-center gap-1.5 text-xs font-semibold transition-all"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--border-soft)',
                    color: 'var(--accent)',
                  }}
                >
                  <Trophy className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-mono tabular-nums">
                    {userRank ? `#${userRank}` : 'Board'}
                  </span>
                </Link>
                <NotificationBell />
              </>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Open navigation menu"
              aria-expanded={menuOpen}
              className="h-9 px-2.5 rounded-xl border inline-flex items-center gap-2 text-xs font-semibold transition-all cursor-pointer"
              style={
                menuOpen
                  ? {
                      backgroundColor: 'var(--accent)',
                      borderColor: 'var(--accent)',
                      color: 'var(--accent-fg)',
                    }
                  : {
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-soft)',
                      color: 'var(--text-main)',
                    }
              }
            >
              {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              <UserAvatar profileIcon={user?.profile_icon} name={user?.name} size="xs" />
              <span className="hidden sm:inline">Menu</span>
            </button>

            {/* Hamburger Dropdown Panel: Profile + Appearance + Sign Out */}
            {menuOpen && (
              <div
                className="absolute right-0 top-full mt-2 w-72 sm:w-80 rounded-2xl border shadow-2xl overflow-hidden z-50"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-soft)',
                }}
              >
                {/* Profile Section */}
                <Link
                  to="/profile"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-between gap-3 p-4 border-b transition-colors hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-soft)',
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <UserAvatar profileIcon={user?.profile_icon} name={user?.name} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">{user?.name}</p>
                      <p className="text-[11px] muted-text truncate">{user?.email}</p>
                      <span
                        className="text-[10px] font-semibold mt-0.5 inline-block"
                        style={{ color: 'var(--accent)' }}
                      >
                        Manage Profile &amp; Password
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 muted-text shrink-0" />
                </Link>

                {isAdmin && (
                  <div className="p-2.5 border-b" style={{ borderColor: 'var(--border-soft)' }}>
                    <Link
                      to="/english/admin"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-3 px-2.5 py-2 rounded-xl transition-all"
                      style={
                        pathname.startsWith('/english/admin')
                          ? { backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }
                          : { color: 'var(--text-main)' }
                      }
                    >
                      <div
                        className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                        style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                      >
                        <Shield className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="block text-xs font-semibold leading-tight">
                          English Admin
                        </span>
                        <span className="block text-[11px] muted-text truncate">
                          Manage lessons &amp; students
                        </span>
                      </div>
                    </Link>
                  </div>
                )}

                {/* Appearance & Sign Out */}
                <div className="p-2.5 space-y-1">
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                    style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-main)' }}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      {isDark ? (
                        <Sun className="w-4 h-4 text-amber-400" />
                      ) : (
                        <Moon className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                      )}
                      <span>{isDark ? 'Dark Mode' : 'Light Mode'}</span>
                    </span>
                    <span
                      className="text-[10px] font-semibold px-2 py-0.5 rounded-md"
                      style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                    >
                      Switch to {isDark ? 'Light' : 'Dark'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="flex-1">{children}</div>
    </div>
  );
}
