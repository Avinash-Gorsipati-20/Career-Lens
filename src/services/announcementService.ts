import { collection, getDocs, query, where } from 'firebase/firestore';
import { auth, requireFirestore } from './firebase';
import { AnnouncementItem } from '../types/admin';

const ANNOUNCEMENTS_COLLECTION = 'announcements';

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

export const mapAnnouncementDoc = (snapshot: any): AnnouncementItem => {
  const d = snapshot.data();
  return {
    id: snapshot.id,
    title: d.title || '',
    description: d.description || '',
    category: d.category || 'General',
    targetAudience: d.targetAudience || 'all',
    targetUserId: d.targetUserId || null,
    status: d.status || 'Draft',
    scheduledFor: optionalTimestampToIso(d.scheduledFor),
    expiryDate: optionalTimestampToIso(d.expiryDate),
    createdBy: d.createdBy || '',
    createdAt: timestampToIso(d.createdAt),
    updatedAt: timestampToIso(d.updatedAt)
  };
};

export const getActiveUserAnnouncements = async (
  userId: string,
  userCreatedAt?: string
): Promise<AnnouncementItem[]> => {
  const currentUser = auth?.currentUser;
  if (!currentUser) return [];

  const database = requireFirestore();
  const [broadcastSnap, targetedSnap] = await Promise.all([
    getDocs(query(
      collection(database, ANNOUNCEMENTS_COLLECTION),
      where('status', 'in', ['Published', 'Scheduled']),
      where('targetAudience', 'in', ['all', 'active_users', 'new_users'])
    )),
    getDocs(query(
      collection(database, ANNOUNCEMENTS_COLLECTION),
      where('status', 'in', ['Published', 'Scheduled']),
      where('targetAudience', '==', 'specific_user'),
      where('targetUserId', '==', userId)
    ))
  ]);

  const now = Date.now();
  const isNewUser = userCreatedAt
    ? now - new Date(userCreatedAt).getTime() <= 30 * 24 * 60 * 60 * 1000
    : false;

  const combined = [...broadcastSnap.docs, ...targetedSnap.docs].map(mapAnnouncementDoc);
  const deduped = Array.from(new Map(combined.map(item => [item.id, item])).values());

  return deduped
    .filter(item => {
      if (item.status === 'Scheduled') {
        if (!item.scheduledFor || new Date(item.scheduledFor).getTime() > now) return false;
      }
      if (item.expiryDate && new Date(item.expiryDate).getTime() < now) {
        return false;
      }
      if (item.targetAudience === 'specific_user') {
        return item.targetUserId === userId;
      }
      if (item.targetAudience === 'new_users') {
        return isNewUser;
      }
      return true;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
};
