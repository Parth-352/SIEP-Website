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
    const snapshot = await adminDb.collection(collectionName).get();
    return snapshot.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
  }

  if (isFirebaseConfigured() && db) {
    const snapshot = await getDocs(collection(db, collectionName));
    return snapshot.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
  }

  return null;
}

export async function readDocById(
  collectionName: string,
  docId: string
): Promise<Record<string, unknown> | null> {
  const adminDb = getAdminDb();
  if (adminDb) {
    const snap = await adminDb.collection(collectionName).doc(docId).get();
    return snap.exists ? ((snap.data() as Record<string, unknown>) || null) : null;
  }

  if (isFirebaseConfigured() && db) {
    const snap = await getDoc(doc(db, collectionName, docId));
    return snap.exists() ? ((snap.data() as Record<string, unknown>) || null) : null;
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
    const snapshot = await adminDb.collection(collectionName).where(field, '==', value).get();
    return snapshot.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
  }

  if (isFirebaseConfigured() && db) {
    const q = query(collection(db, collectionName), where(field, '==', value));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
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
    const snapshot = await adminDb
      .collection(collectionName)
      .orderBy(orderByField, 'desc')
      .limit(maxCount)
      .get();
    return snapshot.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
  }

  if (isFirebaseConfigured() && db) {
    const q = query(collection(db, collectionName), orderBy(orderByField, 'desc'), limit(maxCount));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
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
    return;
  }

  if (isFirebaseConfigured() && db) {
    await setDoc(doc(db, collectionName, docId), payload, { merge });
    return;
  }

  throw new Error('No Firestore backend configured.');
}

export async function deleteDocById(collectionName: string, docId: string): Promise<void> {
  const adminDb = getAdminDb();
  if (adminDb) {
    await adminDb.collection(collectionName).doc(docId).delete();
    return;
  }

  if (isFirebaseConfigured() && db) {
    await deleteDoc(doc(db, collectionName, docId));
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
