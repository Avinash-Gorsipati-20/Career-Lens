import { AccountStatus, SavedDocument, UserProfile } from './documents';

export type AdminSection =
  | 'overview'
  | 'users'
  | 'feedback'
  | 'analytics'
  | 'feature-usage'
  | 'announcements'
  | 'activity-logs'
  | 'settings';

export type DateRangePreset = '7d' | '30d' | '90d' | 'custom';

export interface DateRangeFilter {
  preset: DateRangePreset;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
}

export interface AdminUserRecord {
  uid: string;
  email: string;
  fullName: string;
  role: 'super_admin' | 'admin';
  active: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

export type FeedbackCategory =
  | 'General Feedback'
  | 'Bug Report'
  | 'Feature Request'
  | 'UI/UX Improvement'
  | 'Resume Builder'
  | 'ATS Analysis'
  | 'Portfolio Generator'
  | 'Career Recommendations'
  | 'Other';

export type FeedbackStatus =
  | 'New'
  | 'Under Review'
  | 'In Progress'
  | 'Resolved'
  | 'Rejected';

export interface FeedbackItem {
  id: string;
  feedbackCode: string;
  userId: string;
  userName: string;
  userEmail: string;
  contactEmail: string | null;
  rating: 1 | 2 | 3 | 4 | 5;
  category: FeedbackCategory;
  title: string;
  message: string;
  attachmentUrl: string | null;
  status: FeedbackStatus;
  adminResponse: string | null;
  adminResponderId: string | null;
  adminResponderEmail: string | null;
  respondedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FeedbackInternalNote {
  feedbackId: string;
  notes: string;
  updatedBy: string;
  updatedAt: string;
}

export interface AdminReplyItem {
  id: string;
  feedbackId: string;
  userId: string;
  adminId: string;
  adminEmail: string;
  message: string;
  statusAtReply: FeedbackStatus;
  createdAt: string;
}

export type FeatureKey =
  | 'resume_builder'
  | 'resume_import'
  | 'ats_analysis'
  | 'portfolio_generation'
  | 'career_recommendations'
  | 'skill_gap_analysis'
  | 'learning_roadmap'
  | 'targeted_resume';

export interface UsageEventRecord {
  id: string;
  userId: string;
  feature: FeatureKey;
  action: string;
  metadata?: Record<string, string | number | boolean>;
  createdAt: string;
}

export type AnnouncementCategory =
  | 'Feature Update'
  | 'Maintenance'
  | 'Tip & Guide'
  | 'Security'
  | 'General';

export type AnnouncementStatus = 'Draft' | 'Published' | 'Scheduled' | 'Archived';
export type AnnouncementAudience = 'all' | 'active_users' | 'new_users' | 'specific_user';

export interface AnnouncementItem {
  id: string;
  title: string;
  description: string;
  category: AnnouncementCategory;
  targetAudience: AnnouncementAudience;
  targetUserId: string | null;
  status: AnnouncementStatus;
  scheduledFor: string | null;
  expiryDate: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type AdminActionType =
  | 'ADMIN_LOGIN'
  | 'USER_SUSPENDED'
  | 'USER_ACTIVATED'
  | 'USER_DEACTIVATED'
  | 'USER_UPDATED'
  | 'USER_DELETED'
  | 'FEEDBACK_STATUS_UPDATED'
  | 'FEEDBACK_REPLIED'
  | 'FEEDBACK_NOTE_UPDATED'
  | 'FEEDBACK_DELETED'
  | 'ANNOUNCEMENT_CREATED'
  | 'ANNOUNCEMENT_UPDATED'
  | 'ANNOUNCEMENT_DELETED'
  | 'DATA_EXPORTED'
  | 'ADMIN_ACCESS_UPDATED'
  | 'SETTINGS_UPDATED';

export interface ActivityLogItem {
  id: string;
  adminId: string;
  adminEmail: string;
  action: AdminActionType;
  targetId: string | null;
  targetType: 'user' | 'feedback' | 'announcement' | 'settings' | 'admin' | 'system';
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface AdminUserSummary extends UserProfile {
  status: AccountStatus;
  authProvider: string;
  emailVerified: boolean;
  resumeCount: number;
  portfolioCount: number;
  lastActivityAt: string;
}

export interface AdminUserDetail {
  profile: AdminUserSummary;
  documents: SavedDocument[];
  usageEvents: UsageEventRecord[];
  feedbacks: FeedbackItem[];
  atsHistory: UsageEventRecord[];
  careerHistory: UsageEventRecord[];
  roadmapHistory: UsageEventRecord[];
}

export interface AdminSettingsData {
  notifyOnNewFeedback: boolean;
  notifyOnLowRating: boolean;
  lowRatingThreshold: number;
  notifyOnNewUser: boolean;
  compactTables: boolean;
  defaultDateRange: '7d' | '30d' | '90d';
  defaultUsersPerPage: number;
  autoSuspendUnverifiedDays: number;
  exportIncludePhone: boolean;
  exportIncludeActivityCounts: boolean;
  updatedBy?: string;
  updatedAt?: string;
}
