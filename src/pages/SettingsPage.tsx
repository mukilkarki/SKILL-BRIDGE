import React, { useState } from 'react';
import { Check, Download, LogOut, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api.ts';
import { useAuthRouter } from '../context/AuthContext.tsx';
import { WorkspaceLayout } from '../components/WorkspaceLayout.tsx';

export const SettingsPage: React.FC = () => {
  const { user, profile, logout, navigate } = useAuthRouter();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password confirmation does not match.');
      return;
    }

    setSaving(true);
    try {
      await api.changePassword({ currentPassword, newPassword });
      setSuccess('Password updated securely.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError((err as Error).message || 'Could not update password.');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    setError(null);
    try {
      const payload = await api.exportAccountData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nexora-path-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError((err as Error).message || 'Failed to export learning data.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <WorkspaceLayout
      title="Account Settings"
      subtitle="Manage your account security, export your persisted learning records, or sign out."
    >
      <div className="max-w-3xl space-y-6">
        {/* Account Overview */}
        <section className="rounded-xl bg-[#0B1220] border border-slate-800 p-6">
          <h2 className="text-base font-semibold text-white mb-4">Account Summary</h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-slate-400">Email</dt>
              <dd className="text-slate-100 font-medium mt-0.5">{user?.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Student Name</dt>
              <dd className="text-slate-100 font-medium mt-0.5">{profile?.fullName || 'Not set'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Account Role</dt>
              <dd className="text-slate-100 capitalize mt-0.5">{user?.role}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Member Since</dt>
              <dd className="text-slate-300 font-mono tabular-nums mt-0.5">
                {user?.createdAt ? user.createdAt.slice(0, 10) : '—'}
              </dd>
            </div>
          </dl>
          <div className="mt-5 pt-4 border-t border-slate-800 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-200 border border-slate-700 hover:border-slate-500 cursor-pointer"
            >
              Edit Student Profile
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium text-cyan-300 bg-cyan-950/40 border border-cyan-800/60 hover:bg-cyan-950/70 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{exporting ? 'Exporting...' : 'Export My Data (JSON)'}</span>
            </button>
          </div>
        </section>

        {/* Change Password */}
        <section className="rounded-xl bg-[#0B1220] border border-slate-800 p-6">
          <div className="flex items-center gap-2 mb-4">
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
            <h2 className="text-base font-semibold text-white">Update Password</h2>
          </div>

          {error && (
            <div role="alert" className="mb-4 p-3.5 rounded-lg bg-rose-950/50 border border-rose-800 text-sm text-rose-200">
              {error}
            </div>
          )}
          {success && (
            <div className="mb-4 p-3.5 rounded-lg bg-emerald-950/50 border border-emerald-800 text-sm text-emerald-200 flex items-center gap-2">
              <Check className="w-4 h-4" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div>
              <label htmlFor="cur-pw" className="block text-xs font-medium text-slate-300 mb-1.5">
                Current password
              </label>
              <input
                id="cur-pw"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="new-pw" className="block text-xs font-medium text-slate-300 mb-1.5">
                  New password
                </label>
                <input
                  id="new-pw"
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="conf-pw" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Confirm new password
                </label>
                <input
                  id="conf-pw"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </section>

        {/* Session Controls */}
        <section className="rounded-xl bg-[#0B1220] border border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-white">Active Session</h2>
            <p className="text-xs text-slate-400 mt-1">
              Signing out revokes your current session token immediately on the server.
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-rose-200 bg-rose-950/50 border border-rose-800 hover:bg-rose-900/50 whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign out</span>
          </button>
        </section>
      </div>
    </WorkspaceLayout>
  );
};
