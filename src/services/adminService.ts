import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  DocumentSnapshot,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where
} from 'firebase/firestore';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth, requireFirebaseAuth, requireFirestore } from './firebase';
import {
  ActivityLogItem,
  AdminActionType,
  AdminReplyItem,
  AdminSettingsData,
  AdminUserDetail,
  AdminUserRecord,
  AdminUserSummary,
  AnnouncementAudience,
  AnnouncementCategory,
  AnnouncementItem,
  AnnouncementStatus,
  FeedbackInternalNote,
  FeedbackItem,
  FeedbackStatus,
  UsageEventRecord
} from '../types/admin';
import { AccountStatus, SavedDocument } from '../types/documents';
import { mapFeedbackDoc } from './feedbackService';
import { mapAnnouncementDoc } from './announcementService';

const USERS_COLLECTION = 'users';
const DOCUMENTS_COLLECTION = 'documents';
const FEEDBACK_COLLECTION = 'feedback';
const FEEDBACK_NOTES_COLLECTION = 'feedbackNotes';
const ADMIN_REPLIES_COLLECTION = 'adminReplies';
const ANNOUNCEMENTS_COLLECTION = 'announcements';
const USAGE_EVENTS_COLLECTION = 'usageEvents';
const ACTIVITY_LOGS_COLLECTION = 'activityLogs';
const ADMIN_USERS_COLLECTION = 'adminUsers';
const ADMIN_SETTINGS_COLLECTION = 'adminSettings';

export const DEFAULT_ADMIN_SETTINGS: AdminSettingsData = {
  notifyOnNewFeedback: true,
  notifyOnLowRating: true,
  lowRatingThreshold: 2,
  notifyOnNewUser: false,
  compactTables: false,
  defaultDateRange: '30d',
  defaultUsersPerPage: 15,
  autoSuspendUnverifiedDays: 0,
  exportIncludePhone: false,
  exportIncludeActivityCounts: true
};

const timestampToIso = (value: any): string => {
  if (value?.toDate) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return new Date(0).toISOString();
};

const optionalTimestampToIso = (value: any): string | null => {
  if (!value) return null;
  if (value?.toDate) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return null;
};

export interface AdminVerificationResult {
  isAdmin: boolean;
  role: 'super_admin' | 'admin' | null;
  source: 'claims' | 'allowlist' | 'backend' | null;
  backendReady: boolean;
  adminRecord: AdminUserRecord | null;
}

const getAuthToken = async (): Promise<string | null> => {
  const user = auth?.currentUser;
  if (!user) return null;
  return user.getIdToken();
};

async function callAdminBackend<T = any>(
  method: 'GET' | 'POST',
  action: string,
  payload?: Record<string, unknown>
): Promise<{ ok: true; data: T } | { ok: false; unavailable: boolean; error: string }> {
  try {
    const token = await getAuthToken();
    if (!token) {
      return { ok: false, unavailable: false, error: 'Authentication token unavailable.' };
    }

    const url = method === 'GET' ? `/api/admin?action=${encodeURIComponent(action)}` : '/api/admin';
    const response = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {})
      },
      ...(method === 'POST' ? { body: JSON.stringify({ action, ...payload }) } : {})
    });

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { ok: false, unavailable: true, error: 'Admin backend API is not active in this environment.' };
    }

    const data = await response.json();
    if (response.status === 503 && data?.code === 'BACKEND_NOT_CONFIGURED') {
      return { ok: false, unavailable: true, error: data.error || 'Admin SDK credentials not configured on server.' };
    }
    if (!response.ok) {
      return { ok: false, unavailable: false, error: data?.error || `Request failed (${response.status})` };
    }

    return { ok: true, data };
  } catch {
    return { ok: false, unavailable: true, error: 'Admin backend API unreachable.' };
  }
}

export const verifyAdminAccess = async (): Promise<AdminVerificationResult> => {
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    return { isAdmin: false, role: null, source: null, backendReady: false, adminRecord: null };
  }

  let claimsAdmin = false;
  let claimsRole: 'super_admin' | 'admin' | null = null;

  try {
    const tokenResult = await currentUser.getIdTokenResult(true);
    claimsAdmin = tokenResult.claims.admin === true || tokenResult.claims.role === 'admin' || tokenResult.claims.role === 'super_admin';
    if (tokenResult.claims.role === 'super_admin') claimsRole = 'super_admin';
    else if (claimsAdmin) claimsRole = 'admin';
  } catch {
    // Ignore token refresh errors
  }

  let allowlistRecord: AdminUserRecord | null = null;
  try {
    const database = requireFirestore();
    const allowDoc = await getDoc(doc(database, ADMIN_USERS_COLLECTION, currentUser.uid));
    if (allowDoc.exists()) {
      const d = allowDoc.data();
      if (d.active === true) {
        allowlistRecord = {
          uid: allowDoc.id,
          email: d.email || currentUser.email || '',
          fullName: d.fullName || currentUser.displayName || 'Administrator',
          role: d.role === 'super_admin' ? 'super_admin' : 'admin',
          active: true,
          createdAt: timestampToIso(d.createdAt),
          updatedAt: timestampToIso(d.updatedAt),
          createdBy: d.createdBy
        };
      }
    }
  } catch {
    // Firestore may deny read if not admin
  }

  const backendRes = await callAdminBackend<{ isAdmin: boolean; role?: 'super_admin' | 'admin' }>('GET', 'verify');
  const backendReady = backendRes.ok || (!backendRes.unavailable && backendRes.error !== '');

  if (backendRes.ok && backendRes.data.isAdmin) {
    return {
      isAdmin: true,
      role: backendRes.data.role || allowlistRecord?.role || claimsRole || 'admin',
      source: 'backend',
      backendReady: true,
      adminRecord: allowlistRecord
    };
  }

  if (claimsAdmin || allowlistRecord) {
    return {
      isAdmin: true,
      role: allowlistRecord?.role || claimsRole || 'admin',
      source: claimsAdmin ? 'claims' : 'allowlist',
      backendReady: backendRes.ok,
      adminRecord: allowlistRecord
    };
  }

  return {
    isAdmin: false,
    role: null,
    source: null,
    backendReady,
    adminRecord: null
  };
};

export const sendAdminPasswordReset = async (email: string): Promise<void> => {
  await sendPasswordResetEmail(requireFirebaseAuth(), email.trim());
};

export const logAdminAction = async (
  action: AdminActionType,
  targetType: ActivityLogItem['targetType'],
  targetId: string | null,
  metadata: Record<string, unknown> = {}
): Promise<void> => {
  try {
    const currentUser = auth?.currentUser;
    if (!currentUser) return;
    const database = requireFirestore();
    await addDoc(collection(database, ACTIVITY_LOGS_COLLECTION), {
      adminId: currentUser.uid,
      adminEmail: currentUser.email || 'unknown-admin',
      action,
      targetType,
      targetId,
      metadata,
      createdAt: serverTimestamp()
    });
  } catch (err) {
    console.warn('Could not write admin activity log:', err);
  }
};

export interface PaginatedUsersResult {
  users: AdminUserSummary[];
  lastCursor: DocumentSnapshot | null;
  hasMore: boolean;
  authEnriched: boolean;
}

const getDocumentCountsByUser = async (): Promise<Map<string, { resumes: number; portfolios: number }>> => {
  const database = requireFirestore();
  const snap = await getDocs(collection(database, DOCUMENTS_COLLECTION));
  const counts = new Map<string, { resumes: number; portfolios: number }>();

  snap.docs.forEach(docSnap => {
    const d = docSnap.data();
    const uid = d.userId as string;
    if (!uid) return;
    const current = counts.get(uid) || { resumes: 0, portfolios: 0 };
    if (d.type === 'resume') current.resumes += 1;
    if (d.type === 'portfolio') current.portfolios += 1;
    counts.set(uid, current);
  });

  return counts;
};

export const fetchUsersPage = async (options: {
  pageSize?: number;
  cursor?: DocumentSnapshot | null;
}): Promise<PaginatedUsersResult> => {
  const database = requireFirestore();
  const pageSize = options.pageSize || 15;

  const q = options.cursor
    ? query(collection(database, USERS_COLLECTION), orderBy('createdAt', 'desc'), startAfter(options.cursor), limit(pageSize + 1))
    : query(collection(database, USERS_COLLECTION), orderBy('createdAt', 'desc'), limit(pageSize + 1));

  const [usersSnap, docCounts, authMetaRes] = await Promise.all([
    getDocs(q),
    getDocumentCountsByUser().catch(() => new Map<string, { resumes: number; portfolios: number }>()),
    callAdminBackend<{ users: Record<string, { emailVerified: boolean; lastSignInTime?: string; disabled: boolean; providerId?: string }> }>('GET', 'listAuthUsers')
  ]);

  const docs = usersSnap.docs;
  const hasMore = docs.length > pageSize;
  const pageDocs = hasMore ? docs.slice(0, pageSize) : docs;
  const lastCursor = pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null;
  const authMap = authMetaRes.ok ? authMetaRes.data.users : {};

  const users: AdminUserSummary[] = pageDocs.map(docSnap => {
    const d = docSnap.data();
    const uid = d.uid || docSnap.id;
    const counts = docCounts.get(uid) || { resumes: 0, portfolios: 0 };
    const authMeta = authMap[uid];
    const derivedStatus: AccountStatus = authMeta?.disabled
      ? 'suspended'
      : (d.status || 'active');

    return {
      uid,
      fullName: d.fullName || 'Unnamed User',
      email: d.email || '',
      photoUrl: d.photoUrl || undefined,
      phoneNumber: d.phoneNumber || undefined,
      status: derivedStatus,
      authProvider: authMeta?.providerId || d.authProvider || 'password',
      emailVerified: authMeta ? authMeta.emailVerified : Boolean(d.emailVerified),
      lastLoginAt: authMeta?.lastSignInTime || optionalTimestampToIso(d.lastLoginAt) || undefined,
      lastActivityAt: optionalTimestampToIso(d.lastActivityAt) || optionalTimestampToIso(d.updatedAt) || timestampToIso(d.createdAt),
      createdAt: timestampToIso(d.createdAt),
      updatedAt: timestampToIso(d.updatedAt),
      resumeCount: counts.resumes,
      portfolioCount: counts.portfolios
    };
  });

  return {
    users,
    lastCursor,
    hasMore,
    authEnriched: authMetaRes.ok
  };
};

export const fetchAllUsersForAnalytics = async (): Promise<AdminUserSummary[]> => {
  const database = requireFirestore();
  const [usersSnap, docCounts] = await Promise.all([
    getDocs(query(collection(database, USERS_COLLECTION), orderBy('createdAt', 'desc'))),
    getDocumentCountsByUser().catch(() => new Map<string, { resumes: number; portfolios: number }>())
  ]);

  return usersSnap.docs.map(docSnap => {
    const d = docSnap.data();
    const uid = d.uid || docSnap.id;
    const counts = docCounts.get(uid) || { resumes: 0, portfolios: 0 };
    return {
      uid,
      fullName: d.fullName || 'Unnamed User',
      email: d.email || '',
      photoUrl: d.photoUrl || undefined,
      phoneNumber: d.phoneNumber || undefined,
      status: d.status || 'active',
      authProvider: d.authProvider || 'password',
      emailVerified: Boolean(d.emailVerified),
      lastLoginAt: optionalTimestampToIso(d.lastLoginAt) || undefined,
      lastActivityAt: optionalTimestampToIso(d.lastActivityAt) || optionalTimestampToIso(d.updatedAt) || timestampToIso(d.createdAt),
      createdAt: timestampToIso(d.createdAt),
      updatedAt: timestampToIso(d.updatedAt),
      resumeCount: counts.resumes,
      portfolioCount: counts.portfolios
    };
  });
};

export const fetchAllDocumentsSummary = async (): Promise<Array<{ id: string; userId: string; type: 'resume' | 'portfolio'; name: string; createdAt: string; updatedAt: string }>> => {
  const database = requireFirestore();
  const snap = await getDocs(collection(database, DOCUMENTS_COLLECTION));
  return snap.docs.map(docSnap => {
    const d = docSnap.data();
    return {
      id: docSnap.id,
      userId: d.userId || '',
      type: d.type === 'portfolio' ? 'portfolio' : 'resume',
      name: d.name || 'Untitled',
      createdAt: timestampToIso(d.createdAt),
      updatedAt: timestampToIso(d.updatedAt)
    };
  });
};

export const fetchUserDetail = async (uid: string): Promise<AdminUserDetail> => {
  const database = requireFirestore();
  const [userSnap, docsSnap, eventsSnap, feedbackSnap] = await Promise.all([
    getDoc(doc(database, USERS_COLLECTION, uid)),
    getDocs(query(collection(database, DOCUMENTS_COLLECTION), where('userId', '==', uid))),
    getDocs(query(collection(database, USAGE_EVENTS_COLLECTION), where('userId', '==', uid))),
    getDocs(query(collection(database, FEEDBACK_COLLECTION), where('userId', '==', uid)))
  ]);

  if (!userSnap.exists()) {
    throw new Error('User record not found.');
  }

  const d = userSnap.data();
  const documents: SavedDocument[] = docsSnap.docs
    .map(docSnap => {
      const data = docSnap.data();
      // Keep only non-sensitive metadata for admin overview unless needed
      const content = data.content || {};
      return {
        id: docSnap.id,
        userId: data.userId,
        type: data.type,
        name: data.name || 'Untitled',
        content: {
          templateId: content.templateId,
          themeId: content.themeId
        },
        createdAt: timestampToIso(data.createdAt),
        updatedAt: timestampToIso(data.updatedAt)
      };
    })
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  const usageEvents: UsageEventRecord[] = eventsSnap.docs
    .map(docSnap => {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        userId: data.userId,
        feature: data.feature,
        action: data.action || 'used',
        metadata: data.metadata,
        createdAt: timestampToIso(data.createdAt)
      };
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const feedbacks = feedbackSnap.docs
    .map(mapFeedbackDoc)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const resumes = documents.filter(item => item.type === 'resume').length;
  const portfolios = documents.filter(item => item.type === 'portfolio').length;

  const profile: AdminUserSummary = {
    uid: d.uid || uid,
    fullName: d.fullName || 'Unnamed User',
    email: d.email || '',
    photoUrl: d.photoUrl || undefined,
    phoneNumber: d.phoneNumber || undefined,
    status: d.status || 'active',
    authProvider: d.authProvider || 'password',
    emailVerified: Boolean(d.emailVerified),
    lastLoginAt: optionalTimestampToIso(d.lastLoginAt) || undefined,
    lastActivityAt: optionalTimestampToIso(d.lastActivityAt) || optionalTimestampToIso(d.updatedAt) || timestampToIso(d.createdAt),
    createdAt: timestampToIso(d.createdAt),
    updatedAt: timestampToIso(d.updatedAt),
    resumeCount: resumes,
    portfolioCount: portfolios
  };

  return {
    profile,
    documents,
    usageEvents,
    feedbacks,
    atsHistory: usageEvents.filter(e => e.feature === 'ats_analysis'),
    careerHistory: usageEvents.filter(e => e.feature === 'career_recommendations'),
    roadmapHistory: usageEvents.filter(e => e.feature === 'learning_roadmap' || e.feature === 'skill_gap_analysis')
  };
};

export const updateUserByAdmin = async (
  uid: string,
  updates: { fullName?: string; phoneNumber?: string | null; status?: AccountStatus }
): Promise<{ backendUsed: boolean; note?: string }> => {
  const backendRes = await callAdminBackend('POST', 'updateUser', { uid, ...updates });
  if (backendRes.ok) {
    return { backendUsed: true };
  }
  if (!backendRes.unavailable) {
    throw new Error(backendRes.error);
  }

  // Fallback to Firestore admin rule when server API is not running locally
  const database = requireFirestore();
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp()
  };
  if (updates.fullName !== undefined) payload.fullName = updates.fullName.trim();
  if (updates.phoneNumber !== undefined) payload.phoneNumber = updates.phoneNumber ? updates.phoneNumber.trim() : null;
  if (updates.status !== undefined) payload.status = updates.status;

  await updateDoc(doc(database, USERS_COLLECTION, uid), payload);

  const action: AdminActionType =
    updates.status === 'suspended'
      ? 'USER_SUSPENDED'
      : updates.status === 'deactivated'
        ? 'USER_DEACTIVATED'
        : updates.status === 'active'
          ? 'USER_ACTIVATED'
          : 'USER_UPDATED';

  await logAdminAction(action, 'user', uid, { fields: Object.keys(updates) });

  return {
    backendUsed: false,
    note: updates.status
      ? 'Firestore account status updated. Deploy /api/admin with Firebase Admin credentials to also toggle Firebase Auth sign-in.'
      : undefined
  };
};

export const deleteUserByAdmin = async (uid: string): Promise<{ backendUsed: boolean }> => {
  const backendRes = await callAdminBackend('POST', 'deleteUser', { uid });
  if (backendRes.ok) {
    return { backendUsed: true };
  }
  if (!backendRes.unavailable) {
    throw new Error(backendRes.error);
  }

  const database = requireFirestore();
  // Delete user's saved documents first
  const userDocs = await getDocs(query(collection(database, DOCUMENTS_COLLECTION), where('userId', '==', uid)));
  await Promise.all(userDocs.docs.map(docSnap => deleteDoc(docSnap.ref)));
  await deleteDoc(doc(database, USERS_COLLECTION, uid));
  await logAdminAction('USER_DELETED', 'user', uid, { deletedDocuments: userDocs.size });

  return { backendUsed: false };
};

export const fetchAllFeedback = async (): Promise<FeedbackItem[]> => {
  const database = requireFirestore();
  const snap = await getDocs(query(collection(database, FEEDBACK_COLLECTION), orderBy('createdAt', 'desc')));
  return snap.docs.map(mapFeedbackDoc);
};

export const updateFeedbackRecord = async (
  feedbackId: string,
  payload: {
    status: FeedbackStatus;
    adminResponse?: string;
    userId: string;
  }
): Promise<void> => {
  const currentUser = auth?.currentUser;
  if (!currentUser) throw new Error('Admin authentication required.');

  const database = requireFirestore();
  const updateData: Record<string, unknown> = {
    status: payload.status,
    updatedAt: serverTimestamp()
  };

  const trimmedResponse = payload.adminResponse?.trim();
  if (trimmedResponse) {
    updateData.adminResponse = trimmedResponse;
    updateData.adminResponderId = currentUser.uid;
    updateData.adminResponderEmail = currentUser.email || 'Admin';
    updateData.respondedAt = serverTimestamp();
  }

  await updateDoc(doc(database, FEEDBACK_COLLECTION, feedbackId), updateData);

  if (trimmedResponse) {
    await addDoc(collection(database, ADMIN_REPLIES_COLLECTION), {
      feedbackId,
      userId: payload.userId,
      adminId: currentUser.uid,
      adminEmail: currentUser.email || 'Admin',
      message: trimmedResponse,
      statusAtReply: payload.status,
      createdAt: serverTimestamp()
    });
    await logAdminAction('FEEDBACK_REPLIED', 'feedback', feedbackId, { status: payload.status });
  } else {
    await logAdminAction('FEEDBACK_STATUS_UPDATED', 'feedback', feedbackId, { status: payload.status });
  }
};

export const fetchFeedbackRepliesAdmin = async (feedbackId: string): Promise<AdminReplyItem[]> => {
  const database = requireFirestore();
  const snap = await getDocs(query(
    collection(database, ADMIN_REPLIES_COLLECTION),
    where('feedbackId', '==', feedbackId)
  ));
  return snap.docs
    .map(docSnap => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        feedbackId: d.feedbackId,
        userId: d.userId,
        adminId: d.adminId,
        adminEmail: d.adminEmail || 'Administrator',
        message: d.message || '',
        statusAtReply: d.statusAtReply || 'Under Review',
        createdAt: timestampToIso(d.createdAt)
      };
    })
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
};

export const fetchFeedbackInternalNote = async (feedbackId: string): Promise<FeedbackInternalNote | null> => {
  const database = requireFirestore();
  const snap = await getDoc(doc(database, FEEDBACK_NOTES_COLLECTION, feedbackId));
  if (!snap.exists()) return null;
  const d = snap.data();
  return {
    feedbackId,
    notes: d.notes || '',
    updatedBy: d.updatedBy || '',
    updatedAt: timestampToIso(d.updatedAt)
  };
};

export const saveFeedbackInternalNote = async (feedbackId: string, notes: string): Promise<void> => {
  const currentUser = auth?.currentUser;
  if (!currentUser) throw new Error('Admin authentication required.');
  const database = requireFirestore();
  await setDoc(doc(database, FEEDBACK_NOTES_COLLECTION, feedbackId), {
    feedbackId,
    notes: notes.trim(),
    updatedBy: currentUser.email || currentUser.uid,
    updatedAt: serverTimestamp()
  });
  await logAdminAction('FEEDBACK_NOTE_UPDATED', 'feedback', feedbackId, {});
};

export const deleteFeedbackRecord = async (feedbackId: string): Promise<void> => {
  const database = requireFirestore();
  await deleteDoc(doc(database, FEEDBACK_COLLECTION, feedbackId));
  await deleteDoc(doc(database, FEEDBACK_NOTES_COLLECTION, feedbackId)).catch(() => undefined);
  await logAdminAction('FEEDBACK_DELETED', 'feedback', feedbackId, {});
};

export const fetchAllAnnouncements = async (): Promise<AnnouncementItem[]> => {
  const database = requireFirestore();
  const snap = await getDocs(query(collection(database, ANNOUNCEMENTS_COLLECTION), orderBy('createdAt', 'desc')));
  return snap.docs.map(mapAnnouncementDoc);
};

export const saveAnnouncement = async (
  input: {
    id?: string;
    title: string;
    description: string;
    category: AnnouncementCategory;
    targetAudience: AnnouncementAudience;
    targetUserId?: string | null;
    status: AnnouncementStatus;
    scheduledFor?: string | null;
    expiryDate?: string | null;
  }
): Promise<string> => {
  const currentUser = auth?.currentUser;
  if (!currentUser) throw new Error('Admin authentication required.');

  const database = requireFirestore();
  const payload = {
    title: input.title.trim(),
    description: input.description.trim(),
    category: input.category,
    targetAudience: input.targetAudience,
    targetUserId: input.targetAudience === 'specific_user' ? (input.targetUserId?.trim() || null) : null,
    status: input.status,
    scheduledFor: input.scheduledFor ? Timestamp.fromDate(new Date(input.scheduledFor)) : null,
    expiryDate: input.expiryDate ? Timestamp.fromDate(new Date(input.expiryDate)) : null,
    updatedAt: serverTimestamp()
  };

  if (input.id) {
    await updateDoc(doc(database, ANNOUNCEMENTS_COLLECTION, input.id), payload);
    await logAdminAction('ANNOUNCEMENT_UPDATED', 'announcement', input.id, { status: input.status, title: payload.title });
    return input.id;
  }

  const ref = await addDoc(collection(database, ANNOUNCEMENTS_COLLECTION), {
    ...payload,
    createdBy: currentUser.uid,
    createdAt: serverTimestamp()
  });
  await logAdminAction('ANNOUNCEMENT_CREATED', 'announcement', ref.id, { status: input.status, title: payload.title });
  return ref.id;
};

export const deleteAnnouncementRecord = async (announcementId: string): Promise<void> => {
  const database = requireFirestore();
  await deleteDoc(doc(database, ANNOUNCEMENTS_COLLECTION, announcementId));
  await logAdminAction('ANNOUNCEMENT_DELETED', 'announcement', announcementId, {});
};

export const fetchAllUsageEvents = async (): Promise<UsageEventRecord[]> => {
  const database = requireFirestore();
  const snap = await getDocs(query(collection(database, USAGE_EVENTS_COLLECTION), orderBy('createdAt', 'desc'), limit(2000)));
  return snap.docs.map(docSnap => {
    const d = docSnap.data();
    return {
      id: docSnap.id,
      userId: d.userId || '',
      feature: d.feature,
      action: d.action || 'used',
      metadata: d.metadata,
      createdAt: timestampToIso(d.createdAt)
    };
  });
};

export const fetchActivityLogs = async (maxItems = 250): Promise<ActivityLogItem[]> => {
  const database = requireFirestore();
  const snap = await getDocs(query(collection(database, ACTIVITY_LOGS_COLLECTION), orderBy('createdAt', 'desc'), limit(maxItems)));
  return snap.docs.map(docSnap => {
    const d = docSnap.data();
    return {
      id: docSnap.id,
      adminId: d.adminId || '',
      adminEmail: d.adminEmail || '',
      action: d.action,
      targetId: d.targetId || null,
      targetType: d.targetType || 'system',
      metadata: d.metadata || {},
      createdAt: timestampToIso(d.createdAt)
    };
  });
};

export const fetchAdminSettings = async (): Promise<AdminSettingsData> => {
  const database = requireFirestore();
  const snap = await getDoc(doc(database, ADMIN_SETTINGS_COLLECTION, 'global'));
  if (!snap.exists()) return DEFAULT_ADMIN_SETTINGS;
  const d = snap.data();
  return {
    ...DEFAULT_ADMIN_SETTINGS,
    ...d,
    updatedAt: optionalTimestampToIso(d.updatedAt) || undefined
  };
};

export const saveAdminSettings = async (settings: AdminSettingsData): Promise<void> => {
  const currentUser = auth?.currentUser;
  if (!currentUser) throw new Error('Admin authentication required.');
  const database = requireFirestore();
  await setDoc(doc(database, ADMIN_SETTINGS_COLLECTION, 'global'), {
    ...settings,
    updatedBy: currentUser.email || currentUser.uid,
    updatedAt: serverTimestamp()
  });
  await logAdminAction('SETTINGS_UPDATED', 'settings', 'global', {});
};

export const fetchAdminUsersList = async (): Promise<AdminUserRecord[]> => {
  const database = requireFirestore();
  const snap = await getDocs(collection(database, ADMIN_USERS_COLLECTION));
  return snap.docs.map(docSnap => {
    const d = docSnap.data();
    return {
      uid: docSnap.id,
      email: d.email || '',
      fullName: d.fullName || '',
      role: d.role === 'super_admin' ? 'super_admin' : 'admin',
      active: Boolean(d.active),
      createdAt: timestampToIso(d.createdAt),
      updatedAt: timestampToIso(d.updatedAt),
      createdBy: d.createdBy
    };
  });
};

export const grantOrRevokeAdmin = async (payload: {
  email: string;
  active: boolean;
  role?: 'super_admin' | 'admin';
}): Promise<void> => {
  const backendRes = await callAdminBackend('POST', 'manageAdminAccess', payload);
  if (!backendRes.ok) {
    throw new Error(backendRes.error || 'Admin access changes require the server API.');
  }
};

const sanitizeCsvCell = (value: string | number | boolean | undefined | null): string => {
  const str = String(value ?? '');
  // Mitigate CSV formula injection in spreadsheet tools
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
};

export const exportAuthorizedUsersCsv = async (
  users: AdminUserSummary[],
  options: { includePhone: boolean; includeActivityCounts: boolean }
): Promise<void> => {
  const headers = [
    'User ID',
    'Full Name',
    'Email',
    ...(options.includePhone ? ['Contact Number'] : []),
    'Account Status',
    'Email Verified',
    'Auth Provider',
    'Registration Date',
    'Last Login Date',
    ...(options.includeActivityCounts ? ['Resume Count', 'Portfolio Count', 'Last Activity'] : [])
  ];

  const rows = users.map(u => [
    u.uid,
    u.fullName,
    u.email,
    ...(options.includePhone ? [u.phoneNumber || 'Not provided'] : []),
    u.status,
    u.emailVerified ? 'Verified' : 'Unverified',
    u.authProvider,
    u.createdAt,
    u.lastLoginAt || '',
    ...(options.includeActivityCounts ? [u.resumeCount, u.portfolioCount, u.lastActivityAt] : [])
  ]);

  const csvContent = [headers, ...rows]
    .map(row => row.map(sanitizeCsvCell).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `careerlens_users_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  await logAdminAction('DATA_EXPORTED', 'user', null, {
    exportedCount: users.length,
    includePhone: options.includePhone
  });
};
