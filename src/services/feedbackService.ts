import {
  addDoc,
  collection,
  getDocs,
  query,
  serverTimestamp,
  where
} from 'firebase/firestore';
import { auth, requireFirestore } from './firebase';
import {
  AdminReplyItem,
  FeedbackCategory,
  FeedbackItem,
  FeedbackStatus
} from '../types/admin';

const FEEDBACK_COLLECTION = 'feedback';
const ADMIN_REPLIES_COLLECTION = 'adminReplies';
const CLOUDINARY_UPLOAD_ENDPOINT = 'https://api.cloudinary.com/v1_1';
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_ATTACHMENT_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export const FEEDBACK_CATEGORIES: FeedbackCategory[] = [
  'General Feedback',
  'Bug Report',
  'Feature Request',
  'UI/UX Improvement',
  'Resume Builder',
  'ATS Analysis',
  'Portfolio Generator',
  'Career Recommendations',
  'Other'
];

export const FEEDBACK_STATUSES: FeedbackStatus[] = [
  'New',
  'Under Review',
  'In Progress',
  'Resolved',
  'Rejected'
];

export const RATING_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: '1 Star – Poor',
  2: '2 Stars – Fair',
  3: '3 Stars – Good',
  4: '4 Stars – Very Good',
  5: '5 Stars – Excellent'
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

export const mapFeedbackDoc = (snapshot: any): FeedbackItem => {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    feedbackCode: data.feedbackCode || `FB-${snapshot.id.slice(0, 6).toUpperCase()}`,
    userId: data.userId || '',
    userName: data.userName || 'Anonymous User',
    userEmail: data.userEmail || '',
    contactEmail: data.contactEmail || null,
    rating: (data.rating >= 1 && data.rating <= 5 ? data.rating : 5) as 1 | 2 | 3 | 4 | 5,
    category: data.category || 'General Feedback',
    title: data.title || '',
    message: data.message || '',
    attachmentUrl: data.attachmentUrl || null,
    status: data.status || 'New',
    adminResponse: data.adminResponse || null,
    adminResponderId: data.adminResponderId || null,
    adminResponderEmail: data.adminResponderEmail || null,
    respondedAt: optionalTimestampToIso(data.respondedAt),
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt)
  };
};

let lastSubmissionFingerprint = '';
let lastSubmissionTime = 0;

export const uploadFeedbackAttachment = async (file: File): Promise<string> => {
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    throw new Error('You must be signed in to upload a screenshot.');
  }
  if (!ALLOWED_ATTACHMENT_TYPES.has(file.type)) {
    throw new Error('Only JPG, PNG, or WEBP screenshot images are allowed.');
  }
  if (file.size > MAX_ATTACHMENT_BYTES) {
    throw new Error('Screenshot must be 5 MB or smaller.');
  }

  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;
  if (!cloudName || !uploadPreset) {
    throw new Error('Cloudinary upload is not configured.');
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', uploadPreset);
  formData.append('folder', 'careerlens_feedback');

  let response: Response;
  try {
    response = await fetch(`${CLOUDINARY_UPLOAD_ENDPOINT}/${cloudName}/image/upload`, {
      method: 'POST',
      body: formData
    });
  } catch {
    throw new Error('Unable to reach Cloudinary. Please check your connection and try again.');
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok || typeof result.secure_url !== 'string' || !result.secure_url.startsWith('https://')) {
    throw new Error(result?.error?.message || 'Unable to upload screenshot to Cloudinary.');
  }

  return result.secure_url;
};

export interface SubmitFeedbackInput {
  userName: string;
  userEmail: string;
  contactEmail?: string;
  rating: 1 | 2 | 3 | 4 | 5;
  category: FeedbackCategory;
  title: string;
  message: string;
  attachmentUrl?: string | null;
}

export const submitUserFeedback = async (input: SubmitFeedbackInput): Promise<{ id: string; feedbackCode: string }> => {
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in before submitting feedback.');
  }

  const title = input.title.trim();
  const message = input.message.trim();
  const contactEmail = input.contactEmail?.trim() || null;

  if (![1, 2, 3, 4, 5].includes(input.rating)) {
    throw new Error('Please select a star rating from 1 to 5.');
  }
  if (!FEEDBACK_CATEGORIES.includes(input.category)) {
    throw new Error('Please choose a valid feedback category.');
  }
  if (title.length < 3 || title.length > 160) {
    throw new Error('Feedback title must be between 3 and 160 characters.');
  }
  if (message.length < 10 || message.length > 4000) {
    throw new Error('Detailed feedback message must be between 10 and 4000 characters.');
  }
  if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
    throw new Error('Please enter a valid contact email address.');
  }
  if (input.attachmentUrl && !input.attachmentUrl.startsWith('https://')) {
    throw new Error('Attachment URL must be a valid HTTPS image URL.');
  }

  // Prevent accidental duplicate submissions within 60 seconds
  const fingerprint = `${currentUser.uid}:${input.rating}:${input.category}:${title}:${message}`;
  const now = Date.now();
  if (fingerprint === lastSubmissionFingerprint && now - lastSubmissionTime < 60_000) {
    throw new Error('This feedback was just submitted. Please wait a moment before sending again.');
  }

  const database = requireFirestore();
  const feedbackCode = `FB-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  const docRef = await addDoc(collection(database, FEEDBACK_COLLECTION), {
    feedbackCode,
    userId: currentUser.uid,
    userName: (input.userName || currentUser.displayName || 'CareerLens User').trim().slice(0, 100),
    userEmail: (input.userEmail || currentUser.email || '').trim().slice(0, 160),
    contactEmail,
    rating: input.rating,
    category: input.category,
    title,
    message,
    attachmentUrl: input.attachmentUrl || null,
    status: 'New',
    adminResponse: null,
    adminResponderId: null,
    adminResponderEmail: null,
    respondedAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  lastSubmissionFingerprint = fingerprint;
  lastSubmissionTime = now;

  return { id: docRef.id, feedbackCode };
};

export const getUserFeedbackList = async (userId: string): Promise<FeedbackItem[]> => {
  const currentUser = auth?.currentUser;
  if (!currentUser || currentUser.uid !== userId) {
    throw new Error('You must be signed in to view your submitted feedback.');
  }

  const database = requireFirestore();
  const snap = await getDocs(query(
    collection(database, FEEDBACK_COLLECTION),
    where('userId', '==', userId)
  ));

  return snap.docs
    .map(mapFeedbackDoc)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
};

export const getFeedbackRepliesForUser = async (feedbackId: string, userId: string): Promise<AdminReplyItem[]> => {
  const currentUser = auth?.currentUser;
  if (!currentUser || currentUser.uid !== userId) return [];

  const database = requireFirestore();
  const snap = await getDocs(query(
    collection(database, ADMIN_REPLIES_COLLECTION),
    where('feedbackId', '==', feedbackId),
    where('userId', '==', userId)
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
