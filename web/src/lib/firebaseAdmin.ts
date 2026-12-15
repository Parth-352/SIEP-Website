import { App, cert, getApp, getApps, initializeApp, ServiceAccount } from 'firebase-admin/app';
import { Firestore, getFirestore } from 'firebase-admin/firestore';

function parseServiceAccountFromEnv(): ServiceAccount | null {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.trim();
  if (rawJson) {
    try {
      const jsonText = rawJson.startsWith('{')
        ? rawJson
        : Buffer.from(rawJson, 'base64').toString('utf8');
      const parsed = JSON.parse(jsonText) as Record<string, unknown>;
      const projectId = String(parsed.project_id || parsed.projectId || '').trim();
      const clientEmail = String(parsed.client_email || parsed.clientEmail || '').trim();
      const privateKey = String(parsed.private_key || parsed.privateKey || '')
        .replace(/\\n/g, '\n')
        .trim();

      if (projectId && clientEmail && privateKey) {
        return { projectId, clientEmail, privateKey };
      }
    } catch (err) {
      console.warn('Invalid FIREBASE_SERVICE_ACCOUNT_KEY format:', err);
    }
  }

  const projectId = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    ''
  ).trim();
  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || '').trim();
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || '')
    .replace(/^["']|["']$/g, '')
    .replace(/\\n/g, '\n')
    .trim();

  if (projectId && clientEmail && privateKey) {
    return { projectId, clientEmail, privateKey };
  }

  return null;
}

let cachedApp: App | undefined;
let cachedDb: Firestore | undefined;

export function isFirebaseAdminConfigured(): boolean {
  if (typeof window !== 'undefined') return false;
  return parseServiceAccountFromEnv() !== null;
}

export function getAdminDb(): Firestore | null {
  if (typeof window !== 'undefined') return null;
  if (cachedDb) return cachedDb;

  const serviceAccount = parseServiceAccountFromEnv();
  if (!serviceAccount) return null;

  try {
    cachedApp = getApps().length > 0 ? getApp() : initializeApp({ credential: cert(serviceAccount) });
    cachedDb = getFirestore(cachedApp);
    try {
      cachedDb.settings({ ignoreUndefinedProperties: true });
    } catch {
      // Ignore if settings were already applied on a reused Firestore instance
    }
    return cachedDb;
  } catch (err) {
    console.warn('Firebase Admin initialization notice:', err);
    return null;
  }
}

export const adminDb = getAdminDb();
