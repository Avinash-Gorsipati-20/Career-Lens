import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { Loader2, ShieldAlert } from 'lucide-react';
import { auth, requireFirebaseAuth } from '../../services/firebase';
import {
  AdminVerificationResult,
  DEFAULT_ADMIN_SETTINGS,
  fetchActivityLogs,
  fetchAdminSettings,
  fetchAllAnnouncements,
  fetchAllDocumentsSummary,
  fetchAllFeedback,
  fetchAllUsageEvents,
  fetchAllUsersForAnalytics,
  verifyAdminAccess
} from '../../services/adminService';
import {
  ActivityLogItem,
  AdminSection,
  AdminSettingsData,
  AdminUserSummary,
  AnnouncementItem,
  FeedbackItem,
  UsageEventRecord
} from '../../types/admin';
import { AdminLoginPage } from './AdminLoginPage';
import { AdminLayout } from './AdminLayout';
import { AdminOverviewView } from './AdminOverviewView';
import { AdminUsersView } from './AdminUsersView';
import { AdminUserDetailView } from './AdminUserDetailView';
import { AdminFeedbackView } from './AdminFeedbackView';
import { AdminFeatureUsageView } from './AdminFeatureUsageView';
import { AdminAnnouncementsView } from './AdminAnnouncementsView';
import { AdminActivityLogsView } from './AdminActivityLogsView';
import { AdminSettingsView } from './AdminSettingsView';
import { ToastMessage, ToastStack } from './AdminUi';

const SECTION_FROM_PATH = (pathname: string): AdminSection => {
  const clean = pathname.replace(/^\/admin\/?/, '').replace(/\/+$/, '').toLowerCase();
  switch (clean) {
    case 'users':
      return 'users';
    case 'feedback':
      return 'feedback';
    case 'analytics':
      return 'analytics';
    case 'feature-usage':
      return 'feature-usage';
    case 'announcements':
      return 'announcements';
    case 'activity-logs':
      return 'activity-logs';
    case 'settings':
      return 'settings';
    default:
      return 'overview';
  }
};

export const AdminRoot: React.FC = () => {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [verification, setVerification] = useState<AdminVerificationResult | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<AdminSection>(() =>
    typeof window !== 'undefined' ? SECTION_FROM_PATH(window.location.pathname) : 'overview'
  );
  const [selectedUserUid, setSelectedUserUid] = useState<string | null>(null);
  const [selectedFeedbackFromAlert, setSelectedFeedbackFromAlert] = useState<FeedbackItem | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');

  // Shared real Firestore datasets
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [documents, setDocuments] = useState<
    Array<{ id: string; userId: string; type: 'resume' | 'portfolio'; name: string; createdAt: string; updatedAt: string }>
  >([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [usageEvents, setUsageEvents] = useState<UsageEventRecord[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>([]);
  const [settings, setSettings] = useState<AdminSettingsData>(DEFAULT_ADMIN_SETTINGS);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((tone: ToastMessage['tone'], message: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts(prev => [...prev, { id, tone, message }]);
    window.setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // Verify admin privileges on auth state change
  useEffect(() => {
    if (!auth) {
      setCheckingAuth(false);
      return;
    }

    const unsub = onAuthStateChanged(auth, async firebaseUser => {
      if (!firebaseUser) {
        setVerification(null);
        setCheckingAuth(false);
        return;
      }

      setCheckingAuth(true);
      try {
        const res = await verifyAdminAccess();
        if (!res.isAdmin) {
          setVerification(null);
          setAuthNotice('This signed-in account does not have administrator permissions.');
        } else {
          setVerification(res);
          setAuthNotice(null);
        }
      } catch {
        setVerification(null);
      } finally {
        setCheckingAuth(false);
      }
    });

    return unsub;
  }, []);

  // Sync URL cleanly for admin sub-routes without breaking SPA history
  const navigateSection = (section: AdminSection) => {
    setActiveSection(section);
    setSelectedUserUid(null);
    const targetPath = section === 'overview' ? '/admin' : `/admin/${section}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  };

  useEffect(() => {
    const onPopState = () => {
      if (window.location.pathname.startsWith('/admin')) {
        setActiveSection(SECTION_FROM_PATH(window.location.pathname));
        setSelectedUserUid(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadAllAdminData = useCallback(async () => {
    if (!verification?.isAdmin) return;
    setIsLoadingData(true);
    setLoadError(null);
    try {
      const [uRes, dRes, fRes, aRes, eRes, lRes, sRes] = await Promise.all([
        fetchAllUsersForAnalytics(),
        fetchAllDocumentsSummary(),
        fetchAllFeedback(),
        fetchAllAnnouncements(),
        fetchAllUsageEvents(),
        fetchActivityLogs(),
        fetchAdminSettings()
      ]);
      setUsers(uRes);
      setDocuments(dRes);
      setFeedbacks(fRes);
      setAnnouncements(aRes);
      setUsageEvents(eRes);
      setActivityLogs(lRes);
      setSettings(sRes);
    } catch (err) {
      console.error('Error loading admin dashboard data:', err);
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Unable to load Firestore admin data. Verify your security rules and admin role.'
      );
    } finally {
      setIsLoadingData(false);
    }
  }, [verification?.isAdmin]);

  useEffect(() => {
    if (verification?.isAdmin) {
      void loadAllAdminData();
    }
  }, [verification?.isAdmin, loadAllAdminData]);

  const handleLogout = async () => {
    try {
      await signOut(requireFirebaseAuth());
    } finally {
      setVerification(null);
      window.history.pushState({}, '', '/admin/login');
    }
  };

  const actionableAlerts = useMemo(() => {
    return feedbacks.filter(item => {
      const isNew = settings.notifyOnNewFeedback && item.status === 'New';
      const isLow = settings.notifyOnLowRating && item.rating <= settings.lowRatingThreshold && item.status !== 'Resolved';
      return isNew || isLow;
    });
  }, [feedbacks, settings]);

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#060a14] text-slate-200 flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm font-semibold">
          <Loader2 size={20} className="animate-spin text-blue-400" />
          <span>Verifying administrator session...</span>
        </div>
      </div>
    );
  }

  if (!verification?.isAdmin || !auth?.currentUser) {
    return (
      <AdminLoginPage
        initialNotice={authNotice}
        onAuthenticated={res => {
          setVerification(res);
          setAuthNotice(null);
          if (window.location.pathname === '/admin/login') {
            window.history.pushState({}, '', '/admin');
            setActiveSection('overview');
          }
        }}
      />
    );
  }

  const currentAdmin = auth.currentUser;

  return (
    <>
      <AdminLayout
        activeSection={activeSection}
        onSelectSection={navigateSection}
        adminEmail={currentAdmin.email || ''}
        adminName={verification.adminRecord?.fullName || currentAdmin.displayName || 'Admin'}
        adminRole={verification.role}
        globalSearch={globalSearch}
        onGlobalSearchChange={val => {
          setGlobalSearch(val);
          if (val.trim() && activeSection === 'overview') {
            navigateSection('users');
          }
        }}
        alerts={actionableAlerts}
        onInspectFeedback={item => {
          setSelectedFeedbackFromAlert(item);
          navigateSection('feedback');
        }}
        onLogout={() => void handleLogout()}
      >
        {loadError && (
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs flex items-center justify-between gap-4">
            <span className="flex items-center gap-2">
              <ShieldAlert size={16} className="text-rose-400 shrink-0" />
              <span>{loadError}</span>
            </span>
            <button
              type="button"
              onClick={() => void loadAllAdminData()}
              className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold"
            >
              Retry
            </button>
          </div>
        )}

        {activeSection === 'overview' && (
          <AdminOverviewView
            users={users}
            documents={documents}
            feedbacks={feedbacks}
            usageEvents={usageEvents}
            activityLogs={activityLogs}
            isLoading={isLoadingData}
            onSelectUser={uid => {
              navigateSection('users');
              setSelectedUserUid(uid);
            }}
            onSelectFeedback={item => {
              setSelectedFeedbackFromAlert(item);
              navigateSection('feedback');
            }}
            onNavigateSection={navigateSection}
          />
        )}

        {activeSection === 'users' &&
          (selectedUserUid ? (
            <AdminUserDetailView uid={selectedUserUid} onBack={() => setSelectedUserUid(null)} />
          ) : (
            <AdminUsersView
              globalSearch={globalSearch}
              settings={settings}
              onSelectUser={uid => setSelectedUserUid(uid)}
              onToast={pushToast}
              onDataMutated={() => void loadAllAdminData()}
            />
          ))}

        {activeSection === 'feedback' && (
          <AdminFeedbackView
            feedbacks={feedbacks}
            isLoading={isLoadingData}
            globalSearch={globalSearch}
            initialSelectedFeedback={selectedFeedbackFromAlert}
            onClearInitialSelected={() => setSelectedFeedbackFromAlert(null)}
            onRefresh={loadAllAdminData}
            onToast={pushToast}
          />
        )}

        {(activeSection === 'analytics' || activeSection === 'feature-usage') && (
          <AdminFeatureUsageView
            mode={activeSection}
            users={users}
            documents={documents}
            usageEvents={usageEvents}
            isLoading={isLoadingData}
          />
        )}

        {activeSection === 'announcements' && (
          <AdminAnnouncementsView
            announcements={announcements}
            isLoading={isLoadingData}
            onRefresh={loadAllAdminData}
            onToast={pushToast}
          />
        )}

        {activeSection === 'activity-logs' && (
          <AdminActivityLogsView logs={activityLogs} isLoading={isLoadingData} />
        )}

        {activeSection === 'settings' && (
          <AdminSettingsView
            adminEmail={currentAdmin.email || ''}
            adminName={verification.adminRecord?.fullName || currentAdmin.displayName || 'Admin'}
            adminUid={currentAdmin.uid}
            verification={verification}
            settings={settings}
            onSettingsSaved={updated => {
              setSettings(updated);
              void loadAllAdminData();
            }}
            onLogout={() => void handleLogout()}
            onToast={pushToast}
          />
        )}
      </AdminLayout>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
};
