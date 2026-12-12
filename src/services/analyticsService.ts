import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { FeatureKey } from '../types/admin';

const USAGE_EVENTS_COLLECTION = 'usageEvents';

export const FEATURE_LABELS: Record<FeatureKey, string> = {
  resume_builder: 'Resume Builder',
  resume_import: 'Resume Import',
  ats_analysis: 'ATS Score Analysis',
  portfolio_generation: 'Portfolio Generation',
  career_recommendations: 'Career Recommendations',
  skill_gap_analysis: 'Skill Gap Analysis',
  learning_roadmap: 'Learning Roadmap',
  targeted_resume: 'Job-Specific Resume'
};

const sanitizeMetadata = (
  raw?: Record<string, string | number | boolean | undefined>
): Record<string, string | number | boolean> | undefined => {
  if (!raw) return undefined;
  const entries = Object.entries(raw)
    .filter(([, value]) => value !== undefined && (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'))
    .slice(0, 5)
    .map(([key, value]) => [
      key.slice(0, 40),
      typeof value === 'string' ? value.slice(0, 120) : value as number | boolean
    ]);

  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
};

/**
 * Lightweight, privacy-preserving feature usage tracker.
 * Never stores full resume contents or sensitive PII.
 */
export const trackFeatureUsage = async (
  feature: FeatureKey,
  action: string,
  metadata?: Record<string, string | number | boolean | undefined>
): Promise<void> => {
  try {
    const currentUser = auth?.currentUser;
    if (!currentUser || !db) return;

    const cleanMeta = sanitizeMetadata(metadata);
    await addDoc(collection(db, USAGE_EVENTS_COLLECTION), {
      userId: currentUser.uid,
      feature,
      action: action.slice(0, 60),
      ...(cleanMeta ? { metadata: cleanMeta } : {}),
      createdAt: serverTimestamp()
    });

    // Best-effort lastActivityAt update
    await updateDoc(doc(db, 'users', currentUser.uid), {
      lastActivityAt: serverTimestamp()
    }).catch(() => undefined);
  } catch {
    // Telemetry must never interrupt user workflows
  }
};
