import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useAuthRouter } from '../context/AuthContext.tsx';

export const LoginPage: React.FC = () => {
  const { login, navigate } = useAuthRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const profile = await login(email.trim(), password);
      navigate(profile.onboardingCompleted ? '/dashboard' : '/onboarding', true);
    } catch (err) {
      setError((err as Error).message || 'Unable to sign in. Please verify your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060B14] text-slate-100 flex flex-col">
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-400 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Back to SKILL BRIDGE</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('/register')}
          className="text-xs sm:text-sm font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer whitespace-nowrap"
        >
          Create account
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-md rounded-xl bg-[#0B1220] border border-slate-800 p-6 sm:p-8">
          <p className="text-xs font-medium text-cyan-400 mb-2">Student Workspace Access</p>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight mb-2">Sign in to SKILL BRIDGE</h1>
          <p className="text-sm text-slate-400 mb-6">
            Continue your skill assessment, roadmap milestones, and saved engineering progress.
          </p>

          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-lg bg-rose-950/50 border border-rose-800/80 text-sm text-rose-200"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-slate-200 mb-1.5">
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@university.edu"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-slate-100 placeholder-slate-500 text-sm focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-slate-200 mb-1.5">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-slate-100 placeholder-slate-500 text-sm focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p className="mt-6 pt-5 border-t border-slate-800 text-sm text-slate-400 text-center">
            New to SKILL BRIDGE?{' '}
            <button
              type="button"
              onClick={() => navigate('/register')}
              className="text-cyan-400 hover:text-cyan-300 font-medium cursor-pointer"
            >
              Create your student account
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const { register, navigate } = useAuthRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await register(email.trim(), password, fullName.trim());
      navigate('/onboarding', true);
    } catch (err) {
      setError((err as Error).message || 'Registration failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060B14] text-slate-100 flex flex-col">
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-400 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Back to SKILL BRIDGE</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="text-xs sm:text-sm font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer whitespace-nowrap"
        >
          Sign in
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center px-4 py-8 sm:py-10">
        <div className="w-full max-w-md rounded-xl bg-[#0B1220] border border-slate-800 p-6 sm:p-8">
          <p className="text-xs font-medium text-cyan-400 mb-2">Free Student Account</p>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight mb-2">Create your SKILL BRIDGE account</h1>
          <p className="text-sm text-slate-400 mb-6">
            Save your profile, track skill assessments, and persist your personalized engineering roadmap.
          </p>

          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-lg bg-rose-950/50 border border-rose-800/80 text-sm text-rose-200"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="reg-name" className="block text-sm font-medium text-slate-200 mb-1.5">
                Full name
              </label>
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ananya Sharma"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-slate-100 placeholder-slate-500 text-sm focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-sm font-medium text-slate-200 mb-1.5">
                Email address
              </label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ananya@college.edu"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-slate-100 placeholder-slate-500 text-sm focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-sm font-medium text-slate-200 mb-1.5">
                Password
              </label>
              <input
                id="reg-password"
                type="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-slate-100 placeholder-slate-500 text-sm focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-confirm" className="block text-sm font-medium text-slate-200 mb-1.5">
                Confirm password
              </label>
              <input
                id="reg-confirm"
                type="password"
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-slate-100 placeholder-slate-500 text-sm focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? 'Creating account...' : 'Create account'}
            </button>
          </form>

          <p className="mt-5 text-xs text-slate-500 leading-relaxed">
            By registering, you agree to the{' '}
            <button
              type="button"
              onClick={() => navigate('/terms')}
              className="text-slate-300 underline hover:text-white cursor-pointer"
            >
              Terms of Service
            </button>{' '}
            and{' '}
            <button
              type="button"
              onClick={() => navigate('/privacy')}
              className="text-slate-300 underline hover:text-white cursor-pointer"
            >
              Privacy Policy
            </button>
            .
          </p>
        </div>
      </div>
    </div>
  );
};
