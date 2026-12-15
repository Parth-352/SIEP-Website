import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase';
import { getAdminDb, isFirebaseAdminConfigured } from './firebaseAdmin';

export interface StoredDoc {
  id: string;
  data: Record<string, unknown>;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const DEFAULT_COLLECTION_TTL_MS = 45_000;
const COLLECTION_TTL_MS: Record<string, number> = {
  roster_members: 120_000,
  member_profiles: 120_000,
  team_passwords: 120_000,
  member_passwords: 120_000,
  materials: 90_000,
  google_integrations: 60_000,
  system_meta: 60_000,
  tasks: 45_000,
  logs: 45_000,
  meetings: 45_000,
  task_notifications: 45_000,
  task_activities: 45_000,
};

const readCache = new Map<string, CacheEntry<unknown>>();
const inFlightReads = new Map<string, Promise<unknown>>();

function getCollectionTtl(collectionName: string): number {
  return COLLECTION_TTL_MS[collectionName] ?? DEFAULT_COLLECTION_TTL_MS;
}

export function invalidateFirestoreCollectionCache(collectionName: string): void {
  const prefix = `${collectionName}:`;
  for (const key of readCache.keys()) {
    if (key.startsWith(prefix)) {
      readCache.delete(key);
    }
  }
}

async function cachedFirestoreRead<T>(
  collectionName: string,
  cacheKey: string,
  fetcher: () => Promise<T>
): Promise<T> {
  const fullKey = `${collectionName}:${cacheKey}`;
  const now = Date.now();
  const cached = readCache.get(fullKey) as CacheEntry<T> | undefined;
  if (cached && now < cached.expiresAt) {
    return cached.value;
  }

  const pending = inFlightReads.get(fullKey) as Promise<T> | undefined;
  if (pending) {
    return pending;
  }

  const run = (async () => {
    try {
      const value = await fetcher();
      readCache.set(fullKey, {
        value,
        expiresAt: Date.now() + getCollectionTtl(collectionName),
      });
      return value;
    } catch (err) {
      if (cached) {
        // Serve last-known-good snapshot during transient Firestore quota/network spikes
        // and back off briefly before retrying Firestore.
        readCache.set(fullKey, {
          value: cached.value,
          expiresAt: Date.now() + 30_000,
        });
        return cached.value;
      }
      throw err;
    } finally {
      inFlightReads.delete(fullKey);
    }
  })();

  inFlightReads.set(fullKey, run);
  return run;
}

/**
 * Returns true if either Firebase Admin SDK (preferred on server) or Client SDK is configured.
 */
export function isFirestoreBackendReady(): boolean {
  return Boolean(getAdminDb() || (isFirebaseConfigured() && db));
}

export function formatFirestoreError(err: unknown): string {
  if (err && typeof err === 'object') {
    const record = err as { code?: unknown; message?: unknown };
    const code = typeof record.code === 'string' ? record.code : '';
    const message = typeof record.message === 'string' ? record.message : String(err);
    return code ? `[${code}] ${message}` : message;
  }
  return String(err);
}

export async function readCollectionDocs(collectionName: string): Promise<StoredDoc[] | null> {
  const adminDb = getAdminDb();
  if (adminDb) {
    return cachedFirestoreRead(collectionName, 'all', async () => {
      const snapshot = await adminDb.collection(collectionName).get();
      return snapshot.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
    });
  }

  if (isFirebaseConfigured() && db) {
    return cachedFirestoreRead(collectionName, 'all', async () => {
      const snapshot = await getDocs(collection(db!, collectionName));
      return snapshot.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
    });
  }

  return null;
}

export async function readDocById(
  collectionName: string,
  docId: string
): Promise<Record<string, unknown> | null> {
  const adminDb = getAdminDb();
  if (adminDb) {
    return cachedFirestoreRead(collectionName, `doc:${docId}`, async () => {
      const snap = await adminDb.collection(collectionName).doc(docId).get();
      return snap.exists ? ((snap.data() as Record<string, unknown>) || null) : null;
    });
  }

  if (isFirebaseConfigured() && db) {
    return cachedFirestoreRead(collectionName, `doc:${docId}`, async () => {
      const snap = await getDoc(doc(db!, collectionName, docId));
      return snap.exists() ? ((snap.data() as Record<string, unknown>) || null) : null;
    });
  }

  return null;
}

export async function queryCollectionByField(
  collectionName: string,
  field: string,
  value: string
): Promise<StoredDoc[] | null> {
  const adminDb = getAdminDb();
  if (adminDb) {
    return cachedFirestoreRead(collectionName, `q:${field}=${value}`, async () => {
      const snapshot = await adminDb.collection(collectionName).where(field, '==', value).get();
      return snapshot.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
    });
  }

  if (isFirebaseConfigured() && db) {
    return cachedFirestoreRead(collectionName, `q:${field}=${value}`, async () => {
      const q = query(collection(db!, collectionName), where(field, '==', value));
      const snapshot = await getDocs(q);
      return snapshot.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
    });
  }

  return null;
}

export async function readRecentCollectionDocs(
  collectionName: string,
  orderByField: string,
  maxCount: number
): Promise<StoredDoc[] | null> {
  const adminDb = getAdminDb();
  if (adminDb) {
    return cachedFirestoreRead(collectionName, `recent:${orderByField}:${maxCount}`, async () => {
      const snapshot = await adminDb
        .collection(collectionName)
        .orderBy(orderByField, 'desc')
        .limit(maxCount)
        .get();
      return snapshot.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
    });
  }

  if (isFirebaseConfigured() && db) {
    return cachedFirestoreRead(collectionName, `recent:${orderByField}:${maxCount}`, async () => {
      const q = query(collection(db!, collectionName), orderBy(orderByField, 'desc'), limit(maxCount));
      const snapshot = await getDocs(q);
      return snapshot.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
    });
  }

  return null;
}

export async function writeDoc(
  collectionName: string,
  docId: string,
  payload: Record<string, unknown>,
  merge = true
): Promise<void> {
  const adminDb = getAdminDb();
  if (adminDb) {
    await adminDb.collection(collectionName).doc(docId).set(payload, { merge });
    invalidateFirestoreCollectionCache(collectionName);
    return;
  }

  if (isFirebaseConfigured() && db) {
    await setDoc(doc(db, collectionName, docId), payload, { merge });
    invalidateFirestoreCollectionCache(collectionName);
    return;
  }

  throw new Error('No Firestore backend configured.');
}

export async function deleteDocById(collectionName: string, docId: string): Promise<void> {
  const adminDb = getAdminDb();
  if (adminDb) {
    await adminDb.collection(collectionName).doc(docId).delete();
    invalidateFirestoreCollectionCache(collectionName);
    return;
  }

  if (isFirebaseConfigured() && db) {
    await deleteDoc(doc(db, collectionName, docId));
    invalidateFirestoreCollectionCache(collectionName);
    return;
  }

  throw new Error('No Firestore backend configured.');
}

export function getPersistenceDiagnosticsHint(): string {
  if (!isFirebaseAdminConfigured() && isFirebaseConfigured()) {
    return 'Configure FIREBASE_SERVICE_ACCOUNT_KEY (or FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY) on the server, or check Firestore security rules.';
  }
  return 'Check Firebase Admin credentials and Firestore configuration.';
}
