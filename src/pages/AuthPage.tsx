import { FormEvent, useState } from 'react';
import { Flame, BookOpen, GraduationCap, Wallet, ArrowRight, Sun, Moon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function AuthPage() {
  const { login, register } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
    } catch (err: any) {
      setError(err?.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <button
        onClick={toggleTheme}
        className="fixed top-4 right-4 p-2.5 rounded-xl surface-panel hover:opacity-90"
        title="Toggle theme"
      >
        {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
      </button>

      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
        {/* Left: Brand & Apps Overview */}
        <div className="space-y-5 p-2">
          <div className="inline-flex items-center gap-2.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-600 to-cyan-600 text-white flex items-center justify-center font-bold text-xl shadow-md">
              S
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight">Space</h1>
              <p className="text-xs muted-text">One Account. All Four Apps.</p>
            </div>
          </div>

          <p className="text-sm muted-text leading-relaxed">
            Sign in once to access your daily Sankalps, English Studio, Exam Planner, and Dhan Money Tracker in one unified workspace.
          </p>

          <div className="grid grid-cols-2 gap-3">
            <div className="surface-panel p-3.5 space-y-1">
              <Flame className="w-4 h-4 text-indigo-500" />
              <div className="text-xs font-bold">Sankalp</div>
              <div className="text-[11px] muted-text">Habits, tasks &amp; notes</div>
            </div>
            <div className="surface-panel p-3.5 space-y-1">
              <BookOpen className="w-4 h-4 text-emerald-500" />
              <div className="text-xs font-bold">English Studio</div>
              <div className="text-[11px] muted-text">Lessons, AI tutor &amp; notes</div>
            </div>
            <div className="surface-panel p-3.5 space-y-1">
              <GraduationCap className="w-4 h-4 text-amber-500" />
              <div className="text-xs font-bold">Exam Planner</div>
              <div className="text-[11px] muted-text">Subjects &amp; AI study coach</div>
            </div>
            <div className="surface-panel p-3.5 space-y-1">
              <Wallet className="w-4 h-4 text-cyan-500" />
              <div className="text-xs font-bold">Dhan Tracker</div>
              <div className="text-[11px] muted-text">Expenses, income &amp; charts</div>
            </div>
          </div>
        </div>

        {/* Right: Sign In / Sign Up Form */}
        <div className="surface-panel p-6 sm:p-8">
          <div className="flex rounded-xl p-1 mb-6" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                mode === 'login' ? 'accent-btn shadow-sm' : 'muted-text'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                mode === 'register' ? 'accent-btn shadow-sm' : 'muted-text'
              }`}
            >
              Create Account
            </button>
          </div>

          <h2 className="font-display text-xl font-bold mb-1">
            {mode === 'login' ? 'Welcome back' : 'Create your Space account'}
          </h2>
          <p className="text-xs muted-text mb-5">
            {mode === 'login'
              ? 'Use your existing email & password from any of the apps.'
              : 'One account unlocks all four workspaces automatically.'}
          </p>

          {error && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  className="soft-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1.5">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="soft-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="soft-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="accent-btn w-full py-2.5 text-sm flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <span>{submitting ? 'Please wait...' : mode === 'login' ? 'Sign In to Space' : 'Create Account'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
