import React, { useEffect, useState } from 'react';
import {
  Bell,
  Database,
  Download,
  KeyRound,
  LogOut,
  Save,
  ShieldCheck,
  Sliders,
  UserPlus,
  Users
} from 'lucide-react';
import {
  AdminVerificationResult,
  fetchAdminUsersList,
  grantOrRevokeAdmin,
  saveAdminSettings,
  sendAdminPasswordReset
} from '../../services/adminService';
import { isFirebaseConfigured } from '../../services/firebase';
import { AdminSettingsData, AdminUserRecord } from '../../types/admin';
import { GlassCard } from './AdminUi';

interface AdminSettingsViewProps {
  adminEmail: string;
  adminName: string;
  adminUid: string;
  verification: AdminVerificationResult;
  settings: AdminSettingsData;
  onSettingsSaved: (updated: AdminSettingsData) => void;
  onLogout: () => void;
  onToast: (tone: 'success' | 'error' | 'info', message: string) => void;
}

export const AdminSettingsView: React.FC<AdminSettingsViewProps> = ({
  adminEmail,
  adminName,
  adminUid,
  verification,
  settings,
  onSettingsSaved,
  onLogout,
  onToast
}) => {
  const [form, setForm] = useState<AdminSettingsData>(settings);
  const [isSaving, setIsSaving] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  const [adminsList, setAdminsList] = useState<AdminUserRecord[]>([]);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'admin' | 'super_admin'>('admin');
  const [isUpdatingAdmin, setIsUpdatingAdmin] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    void fetchAdminUsersList()
      .then(setAdminsList)
      .catch(() => setAdminsList([]));
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await saveAdminSettings(form);
      onSettingsSaved(form);
      onToast('success', 'Admin settings saved to Firestore.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!adminEmail) return;
    setIsResettingPassword(true);
    try {
      await sendAdminPasswordReset(adminEmail);
      onToast('success', `Password reset link sent to ${adminEmail} via Firebase Auth.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to send reset email.');
    } finally {
      setIsResettingPassword(false);
    }
  };

  const handleGrantAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminEmail.trim()) return;
    setIsUpdatingAdmin(true);
    try {
      await grantOrRevokeAdmin({
        email: newAdminEmail.trim(),
        active: true,
        role: newAdminRole
      });
      setNewAdminEmail('');
      const updated = await fetchAdminUsersList();
      setAdminsList(updated);
      onToast('success', 'Administrator privileges updated on server.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Server API required for admin provisioning.');
    } finally {
      setIsUpdatingAdmin(false);
    }
  };

  const handleRevokeAdmin = async (email: string) => {
    setIsUpdatingAdmin(true);
    try {
      await grantOrRevokeAdmin({ email, active: false });
      const updated = await fetchAdminUsersList();
      setAdminsList(updated);
      onToast('success', `Revoked admin access for ${email}.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to revoke admin access.');
    } finally {
      setIsUpdatingAdmin(false);
    }
  };

  return (
    <form onSubmit={handleSaveSettings} className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Admin Profile & Session */}
        <GlassCard className="p-5 space-y-4">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldCheck size={16} className="text-blue-400" /> Admin Profile & Security Session
          </h2>
          <div className="p-4 rounded-xl bg-[#070b14] border border-slate-800 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Name</span>
              <span className="font-bold text-white">{adminName || 'Administrator'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Admin Email</span>
              <span className="font-mono text-slate-200">{adminEmail}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Admin UID</span>
              <span className="font-mono text-slate-400">{adminUid}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Verification Source</span>
              <span className="font-mono text-emerald-300 uppercase">
                {verification.source || 'verified'} ({verification.role || 'admin'})
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={isResettingPassword}
              onClick={() => void handlePasswordReset()}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5"
            >
              <KeyRound size={14} className="text-blue-400" />
              <span>{isResettingPassword ? 'Sending...' : 'Send Firebase Password Reset'}</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-bold text-rose-300 inline-flex items-center gap-1.5"
            >
              <LogOut size={14} />
              <span>End Current Session</span>
            </button>
          </div>
        </GlassCard>

        {/* Application Info */}
        <GlassCard className="p-5 space-y-4">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Database size={16} className="text-cyan-400" /> Application & Infrastructure Status
          </h2>
          <div className="p-4 rounded-xl bg-[#070b14] border border-slate-800 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Platform</span>
              <span className="font-bold text-white">CareerLens AI v2.0</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Firebase Project ID</span>
              <span className="font-mono text-slate-200">
                {import.meta.env.VITE_FIREBASE_PROJECT_ID || 'Not set'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Firebase SDK</span>
              <span className={isFirebaseConfigured ? 'text-emerald-400 font-semibold' : 'text-rose-400'}>
                {isFirebaseConfigured ? 'Configured' : 'Missing config'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Cloudinary Media</span>
              <span className={import.meta.env.VITE_CLOUDINARY_CLOUD_NAME ? 'text-emerald-400 font-semibold' : 'text-amber-400'}>
                {import.meta.env.VITE_CLOUDINARY_CLOUD_NAME ? 'Active' : 'Not configured'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Server Admin API (/api/admin)</span>
              <span className={verification.backendReady ? 'text-emerald-400 font-semibold' : 'text-amber-400'}>
                {verification.backendReady ? 'Connected' : 'Firestore RBAC Mode'}
              </span>
            </div>
          </div>
        </GlassCard>

        {/* Notification Preferences */}
        <GlassCard className="p-5 space-y-4">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Bell size={16} className="text-amber-400" /> Notification Preferences
          </h2>
          <div className="space-y-3 text-xs">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-slate-300">Highlight new incoming feedback in alert bell</span>
              <input
                type="checkbox"
                checked={form.notifyOnNewFeedback}
                onChange={e => setForm(prev => ({ ...prev, notifyOnNewFeedback: e.target.checked }))}
                className="rounded border-slate-700 bg-[#060a14] text-blue-600"
              />
            </label>
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-slate-300">Alert immediately on low-rated feedback</span>
              <input
                type="checkbox"
                checked={form.notifyOnLowRating}
                onChange={e => setForm(prev => ({ ...prev, notifyOnLowRating: e.target.checked }))}
                className="rounded border-slate-700 bg-[#060a14] text-blue-600"
              />
            </label>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-300">Low-rating threshold (stars or below)</span>
              <select
                value={form.lowRatingThreshold}
                onChange={e => setForm(prev => ({ ...prev, lowRatingThreshold: Number(e.target.value) }))}
                className="bg-[#070b14] border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
              >
                <option value={1}>1 Star</option>
                <option value={2}>2 Stars</option>
                <option value={3}>3 Stars</option>
              </select>
            </div>
          </div>
        </GlassCard>

        {/* Appearance, User Management & Export Preferences */}
        <GlassCard className="p-5 space-y-4">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Sliders size={16} className="text-purple-400" /> Dashboard, Users & Export Settings
          </h2>
          <div className="space-y-3 text-xs">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-slate-300">Compact table density</span>
              <input
                type="checkbox"
                checked={form.compactTables}
                onChange={e => setForm(prev => ({ ...prev, compactTables: e.target.checked }))}
                className="rounded border-slate-700 bg-[#060a14] text-blue-600"
              />
            </label>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-300">Users per page (pagination size)</span>
              <select
                value={form.defaultUsersPerPage}
                onChange={e => setForm(prev => ({ ...prev, defaultUsersPerPage: Number(e.target.value) }))}
                className="bg-[#070b14] border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
              >
                <option value={10}>10</option>
                <option value={15}>15</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </div>
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-slate-300 flex items-center gap-1.5">
                <Download size={13} className="text-blue-400" /> Include voluntary contact phone in CSV export
              </span>
              <input
                type="checkbox"
                checked={form.exportIncludePhone}
                onChange={e => setForm(prev => ({ ...prev, exportIncludePhone: e.target.checked }))}
                className="rounded border-slate-700 bg-[#060a14] text-blue-600"
              />
            </label>
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-slate-300">Include resume/portfolio counts in CSV export</span>
              <input
                type="checkbox"
                checked={form.exportIncludeActivityCounts}
                onChange={e => setForm(prev => ({ ...prev, exportIncludeActivityCounts: e.target.checked }))}
                className="rounded border-slate-700 bg-[#060a14] text-blue-600"
              />
            </label>
          </div>
        </GlassCard>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isSaving}
          className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2 shadow-lg shadow-blue-600/25"
        >
          <Save size={15} />
          <span>{isSaving ? 'Saving Preferences...' : 'Save Admin Preferences'}</span>
        </button>
      </div>

      {/* Admin Access Control List */}
      <GlassCard className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Users size={16} className="text-emerald-400" /> Authorized Administrators Allowlist
            </h2>
            <p className="text-[11px] text-slate-400">
              Admin records are locked in Firestore (clients cannot self-promote). Granting or revoking access runs via the server Admin SDK.
            </p>
          </div>
        </div>

        {verification.role === 'super_admin' && (
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="email"
              value={newAdminEmail}
              onChange={e => setNewAdminEmail(e.target.value)}
              placeholder="Existing Firebase user email to authorize..."
              className="flex-1 bg-[#070b14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
            />
            <select
              value={newAdminRole}
              onChange={e => setNewAdminRole(e.target.value as 'admin' | 'super_admin')}
              className="bg-[#070b14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
            >
              <option value="admin">Admin</option>
              <option value="super_admin">Super Admin</option>
            </select>
            <button
              type="button"
              disabled={isUpdatingAdmin || !newAdminEmail.trim()}
              onClick={e => void handleGrantAdmin(e)}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <UserPlus size={14} />
              <span>Authorize Admin</span>
            </button>
          </div>
        )}

        {adminsList.length === 0 ? (
          <p className="text-xs text-slate-500">
            No documents in <code className="text-slate-300">adminUsers</code> collection yet (or access uses Firebase custom claims directly).
          </p>
        ) : (
          <div className="divide-y divide-slate-800/70">
            {adminsList.map(item => (
              <div key={item.uid} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-bold text-white">{item.fullName || item.email}</p>
                  <p className="text-[11px] text-slate-400 font-mono">
                    {item.email} • {item.uid}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-300 text-[10px] font-bold uppercase">
                    {item.role}
                  </span>
                  {verification.role === 'super_admin' && item.uid !== adminUid && item.active && (
                    <button
                      type="button"
                      disabled={isUpdatingAdmin}
                      onClick={() => void handleRevokeAdmin(item.email)}
                      className="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-[11px] font-semibold"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </form>
  );
};
