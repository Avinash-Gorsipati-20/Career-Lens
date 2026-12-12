import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { DocumentSnapshot } from 'firebase/firestore';
import {
  Activity,
  Ban,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  Loader2,
  Power,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
  XCircle
} from 'lucide-react';
import {
  deleteUserByAdmin,
  exportAuthorizedUsersCsv,
  fetchUsersPage,
  updateUserByAdmin
} from '../../services/adminService';
import { AdminSettingsData, AdminUserSummary } from '../../types/admin';
import { AccountStatus } from '../../types/documents';
import { ConfirmDialog, EmptyState, GlassCard, SkeletonTable } from './AdminUi';

interface AdminUsersViewProps {
  globalSearch: string;
  settings: AdminSettingsData;
  onSelectUser: (uid: string) => void;
  onToast: (tone: 'success' | 'error' | 'info', message: string) => void;
  onDataMutated: () => void;
}

const STATUS_BADGE: Record<AccountStatus, string> = {
  active: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  deactivated: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  suspended: 'bg-rose-500/15 text-rose-300 border-rose-500/30'
};

export const AdminUsersView: React.FC<AdminUsersViewProps> = ({
  globalSearch,
  settings,
  onSelectUser,
  onToast,
  onDataMutated
}) => {
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [lastCursor, setLastCursor] = useState<DocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [authEnriched, setAuthEnriched] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  // Filters
  const [searchTerm, setSearchTerm] = useState(globalSearch);
  const [statusFilter, setStatusFilter] = useState<'all' | AccountStatus>('all');
  const [providerFilter, setProviderFilter] = useState<string>('all');
  const [regFrom, setRegFrom] = useState('');
  const [regTo, setRegTo] = useState('');

  // Edit modal
  const [editTarget, setEditTarget] = useState<AdminUserSummary | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Confirm delete / status change
  const [deleteTarget, setDeleteTarget] = useState<AdminUserSummary | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [statusPendingId, setStatusPendingId] = useState<string | null>(null);

  useEffect(() => {
    if (globalSearch) setSearchTerm(globalSearch);
  }, [globalSearch]);

  const pageSize = settings.defaultUsersPerPage || 15;

  const loadFirstPage = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetchUsersPage({ pageSize });
      setUsers(res.users);
      setLastCursor(res.lastCursor);
      setHasMore(res.hasMore);
      setAuthEnriched(res.authEnriched);
    } catch (err) {
      console.error('Failed to load users:', err);
      onToast('error', 'Unable to fetch users from Firestore. Verify admin rules.');
    } finally {
      setIsLoading(false);
    }
  }, [pageSize, onToast]);

  useEffect(() => {
    void loadFirstPage();
  }, [loadFirstPage]);

  const loadNextPage = async () => {
    if (!lastCursor || isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const res = await fetchUsersPage({ pageSize, cursor: lastCursor });
      setUsers(prev => {
        const seen = new Set(prev.map(u => u.uid));
        return [...prev, ...res.users.filter(u => !seen.has(u.uid))];
      });
      setLastCursor(res.lastCursor);
      setHasMore(res.hasMore);
    } catch (err) {
      onToast('error', 'Failed to load next user page.');
    } finally {
      setIsLoadingMore(false);
    }
  };

  const providers = useMemo(() => {
    const set = new Set(users.map(u => u.authProvider));
    return Array.from(set).sort();
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const fromMs = regFrom ? new Date(`${regFrom}T00:00:00`).getTime() : null;
    const toMs = regTo ? new Date(`${regTo}T23:59:59`).getTime() : null;

    return users.filter(u => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (providerFilter !== 'all' && u.authProvider !== providerFilter) return false;
      if (fromMs && new Date(u.createdAt).getTime() < fromMs) return false;
      if (toMs && new Date(u.createdAt).getTime() > toMs) return false;
      if (q) {
        const matches =
          u.fullName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.uid.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [users, searchTerm, statusFilter, providerFilter, regFrom, regTo]);

  const handleStatusChange = async (user: AdminUserSummary, status: AccountStatus) => {
    setStatusPendingId(user.uid);
    try {
      const result = await updateUserByAdmin(user.uid, { status });
      setUsers(prev => prev.map(u => (u.uid === user.uid ? { ...u, status } : u)));
      onToast(
        'success',
        result.note
          ? `User status set to ${status}. ${result.note}`
          : `User ${user.fullName} marked as ${status}.`
      );
      onDataMutated();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to update user status.');
    } finally {
      setStatusPendingId(null);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || !editName.trim()) return;
    setIsSavingEdit(true);
    try {
      await updateUserByAdmin(editTarget.uid, {
        fullName: editName.trim(),
        phoneNumber: editPhone.trim() || null
      });
      setUsers(prev =>
        prev.map(u =>
          u.uid === editTarget.uid
            ? { ...u, fullName: editName.trim(), phoneNumber: editPhone.trim() || undefined }
            : u
        )
      );
      setEditTarget(null);
      onToast('success', 'User profile updated and logged.');
      onDataMutated();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to update user.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteUserByAdmin(deleteTarget.uid);
      setUsers(prev => prev.filter(u => u.uid !== deleteTarget.uid));
      onToast('success', `User ${deleteTarget.email || deleteTarget.uid} deleted.`);
      setDeleteTarget(null);
      onDataMutated();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to delete user.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      await exportAuthorizedUsersCsv(filteredUsers, {
        includePhone: settings.exportIncludePhone,
        includeActivityCounts: settings.exportIncludeActivityCounts
      });
      onToast('success', `Exported ${filteredUsers.length} user records to CSV (logged in Audit Trail).`);
      onDataMutated();
    } catch (err) {
      onToast('error', 'Failed to export CSV.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar & Filters */}
      <GlassCard className="p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search size={15} className="absolute left-3.5 top-2.5 text-slate-500" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Search by full name, email, or User ID..."
              className="w-full bg-[#070b14] border border-slate-800 rounded-xl pl-10 pr-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value as 'all' | AccountStatus)}
              className="bg-[#070b14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="deactivated">Deactivated</option>
              <option value="suspended">Suspended</option>
            </select>

            <select
              value={providerFilter}
              onChange={e => setProviderFilter(e.target.value)}
              className="bg-[#070b14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200"
            >
              <option value="all">All Auth Providers</option>
              {providers.map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>

            <input
              type="date"
              value={regFrom}
              onChange={e => setRegFrom(e.target.value)}
              title="Registered from"
              className="bg-[#070b14] border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-200"
            />
            <input
              type="date"
              value={regTo}
              onChange={e => setRegTo(e.target.value)}
              title="Registered to"
              className="bg-[#070b14] border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-200"
            />

            <button
              type="button"
              onClick={() => void handleExportCsv()}
              disabled={filteredUsers.length === 0}
              className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span>
            Showing <strong className="text-white">{filteredUsers.length}</strong> loaded user(s)
            {hasMore ? ' (more pages available)' : ''}
          </span>
          <span>
            {authEnriched
              ? 'Live Firebase Auth metadata connected'
              : 'Using Firestore profile metadata (deploy /api/admin for live Auth status sync)'}
          </span>
        </div>
      </GlassCard>

      {/* Users Table */}
      <GlassCard className="overflow-hidden">
        {isLoading ? (
          <SkeletonTable rows={6} />
        ) : filteredUsers.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Users size={20} />}
              title="No matching users"
              description="Adjust your search query or filters to view user accounts."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800/90 bg-[#090f1d] text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-3">Contact</th>
                  <th className="py-3 px-3">Provider / Verified</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Docs</th>
                  <th className="py-3 px-3">Registered / Last Login</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {filteredUsers.map(user => {
                  const rowBusy = statusPendingId === user.uid;
                  return (
                    <tr
                      key={user.uid}
                      className={`hover:bg-slate-900/50 transition-colors ${
                        settings.compactTables ? 'text-[11px]' : ''
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          {user.photoUrl ? (
                            <img
                              src={user.photoUrl}
                              alt={user.fullName}
                              className="w-9 h-9 rounded-xl object-cover border border-slate-700 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-xl bg-blue-600/20 text-blue-300 font-bold flex items-center justify-center shrink-0">
                              {(user.fullName || 'U')[0].toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-white truncate">{user.fullName}</p>
                            <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
                            <p className="text-[10px] font-mono text-slate-500 truncate">ID: {user.uid}</p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 text-slate-300 whitespace-nowrap">
                        {user.phoneNumber ? (
                          <span>{user.phoneNumber}</span>
                        ) : (
                          <span className="text-slate-500 italic">Not provided</span>
                        )}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap space-y-1">
                        <p className="font-mono text-[11px] text-slate-300">{user.authProvider}</p>
                        {user.emailVerified ? (
                          <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400">
                            <CheckCircle2 size={11} /> Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] text-amber-400">
                            <XCircle size={11} /> Unverified
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${STATUS_BADGE[user.status]}`}
                        >
                          {user.status}
                        </span>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <p className="text-slate-200 font-semibold">
                          {user.resumeCount}R / {user.portfolioCount}P
                        </p>
                        <p className="text-[10px] text-slate-500">
                          Active {new Date(user.lastActivityAt).toLocaleDateString()}
                        </p>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap text-[11px] text-slate-400">
                        <p>Joined: {new Date(user.createdAt).toLocaleDateString()}</p>
                        <p>
                          Login:{' '}
                          {user.lastLoginAt
                            ? new Date(user.lastLoginAt).toLocaleDateString()
                            : '—'}
                        </p>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onSelectUser(user.uid)}
                            title="View User Details & Activity"
                            className="p-1.5 rounded-lg bg-slate-900 hover:bg-blue-600/20 text-slate-300 hover:text-blue-300 border border-slate-800"
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectUser(user.uid)}
                            title="View Activity"
                            className="p-1.5 rounded-lg bg-slate-900 hover:bg-cyan-600/20 text-slate-300 hover:text-cyan-300 border border-slate-800"
                          >
                            <Activity size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditTarget(user);
                              setEditName(user.fullName);
                              setEditPhone(user.phoneNumber || '');
                            }}
                            title="Edit Permitted Profile Info"
                            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800"
                          >
                            <Edit3 size={14} />
                          </button>

                          {user.status !== 'active' ? (
                            <button
                              type="button"
                              disabled={rowBusy}
                              onClick={() => void handleStatusChange(user, 'active')}
                              title="Activate Account"
                              className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                            >
                              <UserCheck size={14} />
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={rowBusy}
                                onClick={() => void handleStatusChange(user, 'deactivated')}
                                title="Deactivate Account"
                                className="p-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30"
                              >
                                <Power size={14} />
                              </button>
                              <button
                                type="button"
                                disabled={rowBusy}
                                onClick={() => void handleStatusChange(user, 'suspended')}
                                title="Suspend Account"
                                className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30"
                              >
                                <Ban size={14} />
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() => setDeleteTarget(user)}
                            title="Delete Account"
                            className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/30"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {hasMore && (
          <div className="p-4 border-t border-slate-800/80 flex justify-center">
            <button
              type="button"
              disabled={isLoadingMore}
              onClick={() => void loadNextPage()}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 inline-flex items-center gap-2"
            >
              {isLoadingMore && <Loader2 size={14} className="animate-spin" />}
              <span>Load More Users</span>
            </button>
          </div>
        )}
      </GlassCard>

      {/* Edit Profile Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md bg-[#0b1222] border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Edit Permitted User Fields</h3>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="p-1.5 text-slate-400 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Full Name</label>
              <input
                type="text"
                required
                value={editName}
                onChange={e => setEditName(e.target.value)}
                className="w-full bg-[#060a14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                Contact Number (optional — clear if not provided)
              </label>
              <input
                type="text"
                value={editPhone}
                onChange={e => setEditPhone(e.target.value)}
                placeholder="Leave blank if not provided"
                className="w-full bg-[#060a14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingEdit}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white"
              >
                {isSavingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Account Deletion */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete User Account?"
        description={`This will permanently remove ${deleteTarget?.email || deleteTarget?.uid}'s profile and saved cloud documents. This action cannot be undone and will be recorded in the Admin Activity Log.`}
        confirmLabel="Delete Account"
        isLoading={isDeleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
};
