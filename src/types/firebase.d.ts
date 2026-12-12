/* The installed Firebase package does not expose declarations to this project's bundler resolver. */
declare module 'firebase/app' {
  export function initializeApp(config: Record<string, string | undefined>): any;
  export function getApps(): any[];
  export function getApp(): any;
}

declare module 'firebase/auth' {
  export type IdTokenResult = {
    token: string;
    claims: Record<string, any>;
  };
  export type User = {
    uid: string;
    email: string | null;
    displayName: string | null;
    photoURL: string | null;
    emailVerified: boolean;
    providerData: Array<{ providerId?: string; email?: string | null }>;
    metadata?: { creationTime?: string; lastSignInTime?: string };
    getIdToken: (forceRefresh?: boolean) => Promise<string>;
    getIdTokenResult: (forceRefresh?: boolean) => Promise<IdTokenResult>;
  };
  export const browserLocalPersistence: any;
  export const browserSessionPersistence: any;
  export function getAuth(app?: any): any;
  export function setPersistence(auth: any, persistence: any): Promise<void>;
  export function sendPasswordResetEmail(auth: any, email: string): Promise<void>;
  export class GoogleAuthProvider { setCustomParameters(params: Record<string, string>): void; }
  export class GithubAuthProvider {}
  export class OAuthProvider { constructor(providerId: string); }
  export function signInWithPopup(auth: any, provider: any): Promise<{ user: User }>;
  export function signInWithEmailAndPassword(auth: any, email: string, password: string): Promise<{ user: User }>;
  export function createUserWithEmailAndPassword(auth: any, email: string, password: string): Promise<{ user: User }>;
  export function signOut(auth: any): Promise<void>;
  export function onAuthStateChanged(auth: any, callback: (user: User | null) => void): () => void;
  export function updateProfile(user: User, profile: { displayName?: string; photoURL?: string }): Promise<void>;
}

declare module 'firebase/firestore' {
  export type DocumentSnapshot = {
    id: string;
    exists: () => boolean;
    data: () => any;
    ref: any;
  };
  export type QuerySnapshot = {
    docs: DocumentSnapshot[];
    size: number;
    empty: boolean;
  };
  export class Timestamp {
    static fromDate(date: Date): Timestamp;
    static now(): Timestamp;
    toDate(): Date;
  }
  export function getFirestore(app?: any): any;
  export function collection(db: any, path: string): any;
  export function doc(db: any, path: string, id?: string): any;
  export function getDoc(reference: any): Promise<DocumentSnapshot>;
  export function getDocs(query: any): Promise<QuerySnapshot>;
  export function addDoc(reference: any, data: Record<string, unknown>): Promise<any>;
  export function setDoc(reference: any, data: Record<string, unknown>, options?: { merge?: boolean }): Promise<void>;
  export function updateDoc(reference: any, data: Record<string, unknown>): Promise<void>;
  export function deleteDoc(reference: any): Promise<void>;
  export function query(reference: any, ...constraints: any[]): any;
  export function where(fieldPath: string, opStr: string, value: unknown): any;
  export function orderBy(fieldPath: string, directionStr?: 'asc' | 'desc'): any;
  export function limit(limitCount: number): any;
  export function startAfter(snapshot: any): any;
  export function serverTimestamp(): unknown;
}
