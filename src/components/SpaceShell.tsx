import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutGrid,
  Flame,
  BookOpen,
  GraduationCap,
  Wallet,
  Sun,
  Moon,
  LogOut,
  Shield,
  User as UserIcon,
  Menu,
  X,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import UserAvatar from './UserAvatar';

const APPS = [
  { id: 'hub', label: 'Space Hub', desc: 'All apps overview', path: '/', match: (p: string) => p === '/', icon: LayoutGrid },
  { id: 'sankalp', label: 'Sankalp', desc: 'Habits, tasks & notes', path: '/sankalp', match: (p: string) => p.startsWith('/sankalp'), icon: Flame },
  { id: 'english', label: 'English Studio', desc: 'Lessons & AI tutor', path: '/english', match: (p: string) => p.startsWith('/english') && !p.startsWith('/english/admin'), icon: BookOpen },
  { id: 'exam', label: 'Exam Planner', desc: 'Subjects & AI coach', path: '/exam', match: (p: string) => p.startsWith('/exam'), icon: GraduationCap },
  { id: 'dhan', label: 'Dhan Tracker', desc: 'Expenses & income', path: '/dhan', match: (p: string) => p.startsWith('/dhan'), icon: Wallet },
];

export default function SpaceShell({ children }: { children: React.ReactNode }) {
  const { user, isAdmin, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const activeApp =
    APPS.find((a) => a.match(pathname)) ||
    (pathname.startsWith('/english/admin')
      ? { label: 'English Admin', icon: Shield }
      : pathname === '/profile'
        ? { label: 'Profile', icon: UserIcon }
        : APPS[0]);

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

  const userInitial = (user?.name || user?.email || 'U').charAt(0).toUpperCase();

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
          {/* Left: Brand + Active Section Indicator */}
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="flex items-center gap-2.5 shrink-0">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center font-display font-bold text-sm shadow-sm"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                S
              </div>
              <span className="font-display font-bold text-base tracking-tight">Space</span>
            </Link>

            <span className="muted-text text-xs">/</span>
            <span className="accent-pill truncate">{activeApp.label}</span>
          </div>

          {/* Right: Theme Toggle + Hamburger Menu */}
          <div className="flex items-center gap-2 relative" ref={menuRef}>
            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? 'Switch to Light mode' : 'Switch to Dark mode'}
              className="h-9 px-2.5 rounded-xl border inline-flex items-center gap-1.5 text-xs font-semibold transition-all"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-soft)',
                color: 'var(--accent)',
              }}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span className="hidden sm:inline">{isDark ? 'Dark' : 'Light'}</span>
            </button>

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

            {/* Hamburger Dropdown Panel: Profile + Apps + Sign Out */}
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

                {/* Apps List */}
                <div className="p-2.5 space-y-1">
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider muted-text">
                    Apps
                  </div>
                  {APPS.map((app) => {
                    const active = app.match(pathname);
                    const Icon = app.icon;
                    return (
                      <Link
                        key={app.id}
                        to={app.path}
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-3 px-2.5 py-2 rounded-xl transition-all"
                        style={
                          active
                            ? { backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }
                            : { color: 'var(--text-main)' }
                        }
                      >
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                          style={
                            active
                              ? { backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }
                              : { backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }
                          }
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="block text-xs font-semibold leading-tight">
                            {app.label}
                          </span>
                          <span className="block text-[11px] muted-text truncate">
                            {app.desc}
                          </span>
                        </div>
                      </Link>
                    );
                  })}

                  {isAdmin && (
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
                  )}
                </div>

                {/* Sign Out */}
                <div className="p-2.5 border-t" style={{ borderColor: 'var(--border-soft)' }}>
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
