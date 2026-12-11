import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase.ts';
import type {
  AppSettings,
  ChatMessage,
  Conversation,
  SupportedLanguage,
  UserProfile,
  UserRole,
} from '../shared/types.ts';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  clampMessageContent,
  MAX_DISPLAY_NAME_LENGTH,
  MAX_SOURCE_URLS,
  MAX_SYSTEM_PROMPT_LENGTH,
  truncateTitle,
} from '../shared/validation.ts';

function toMillis(val: unknown): number {
  if (typeof val === 'number') return val;
  if (val && typeof val === 'object' && 'toMillis' in val) {
    return (val as Timestamp).toMillis();
  }
  return Date.now();
}

export async function syncUserProfile(
  firebaseUser: User,
  preferredLanguage: SupportedLanguage,
  pendingDisplayName?: string,
): Promise<UserProfile> {
  const userPath = `users/${firebaseUser.uid}`;
  const userRef = doc(db, 'users', firebaseUser.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const isBootstrapAdmin =
    firebaseUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL &&
    firebaseUser.emailVerified === true;

  if (!existingSnap.exists()) {
    const cleanName = (
      pendingDisplayName ||
      firebaseUser.displayName ||
      firebaseUser.email?.split('@')[0] ||
      'User'
    )
      .trim()
      .slice(0, MAX_DISPLAY_NAME_LENGTH);

    const role: UserRole = isBootstrapAdmin ? 'admin' : 'user';
    const newProfile = {
      uid: firebaseUser.uid,
      email: (firebaseUser.email ?? '').slice(0, 255),
      displayName: cleanName || 'User',
      role,
      preferredLanguage,
      isActive: true,
      messageCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(userRef, newProfile);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }

    return {
      ...newProfile,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  }

  const data = existingSnap.data() as UserProfile;

  let effectiveRole: UserRole = data.role;
  if (isBootstrapAdmin && data.role !== 'admin') {
    try {
      await updateDoc(userRef, {
        role: 'admin',
        updatedAt: serverTimestamp(),
      });
      effectiveRole = 'admin';
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }
  } else if (data.role !== 'admin' && firebaseUser.emailVerified) {
    try {
      const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
      if (adminSnap.exists()) {
        effectiveRole = 'admin';
      }
    } catch {
      // Not an admin record
    }
  }

  return {
    ...data,
    role: effectiveRole,
  };
}

export async function updateUserPreferredLanguage(
  uid: string,
  preferredLanguage: SupportedLanguage,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      preferredLanguage,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function incrementUserMessageCount(
  uid: string,
  currentCount: number,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      messageCount: Math.max(0, currentCount) + 1,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchUserConversations(uid: string): Promise<Conversation[]> {
  const path = 'conversations';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(50),
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        title: String(data.title ?? 'Conversation'),
        language: (data.language ?? 'vi') as SupportedLanguage,
        searchEnabled: Boolean(data.searchEnabled),
        messageCount: Number(data.messageCount ?? 0),
        createdAt: toMillis(data.createdAt),
        updatedAt: toMillis(data.updatedAt),
      } satisfies Conversation;
    });
    return items.sort((a, b) => Number(b.updatedAt) - Number(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createFirestoreConversation(
  uid: string,
  conv: Omit<Conversation, 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const path = `conversations/${conv.id}`;
  try {
    await setDoc(doc(db, 'conversations', conv.id), {
      id: conv.id,
      ownerId: uid,
      title: truncateTitle(conv.title),
      language: conv.language,
      searchEnabled: conv.searchEnabled,
      messageCount: conv.messageCount,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFirestoreConversation(
  convId: string,
  patch: Partial<Pick<Conversation, 'title' | 'language' | 'searchEnabled' | 'messageCount'>>,
): Promise<void> {
  const path = `conversations/${convId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.title !== undefined) payload.title = truncateTitle(patch.title);
  if (patch.language !== undefined) payload.language = patch.language;
  if (patch.searchEnabled !== undefined) payload.searchEnabled = patch.searchEnabled;
  if (patch.messageCount !== undefined) payload.messageCount = patch.messageCount;

  try {
    await updateDoc(doc(db, 'conversations', convId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFirestoreConversation(convId: string, uid: string): Promise<void> {
  const msgsPath = `conversations/${convId}/messages`;
  try {
    const msgsQuery = query(
      collection(db, msgsPath),
      where('ownerId', '==', uid),
      limit(100),
    );
    const snap = await getDocs(msgsQuery);
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, msgsPath);
  }

  const convPath = `conversations/${convId}`;
  try {
    await deleteDoc(doc(db, 'conversations', convId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, convPath);
  }
}

export async function fetchConversationMessages(
  convId: string,
  uid: string,
): Promise<ChatMessage[]> {
  const path = `conversations/${convId}/messages`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    const msgs = snap.docs.map((d) => {
      const data = d.data();
      const urls = Array.isArray(data.sourceUrls)
        ? (data.sourceUrls as string[]).slice(0, MAX_SOURCE_URLS)
        : [];
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        role: (data.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
        content: String(data.content ?? ''),
        language: (data.language ?? 'vi') as SupportedLanguage,
        usedSearch: Boolean(data.usedSearch),
        sourceUrls: urls,
        sources: urls.map((url) => {
          try {
            return { title: new URL(url).hostname, url };
          } catch {
            return { title: url, url };
          }
        }),
        createdAt: toMillis(data.createdAt),
      } satisfies ChatMessage;
    });
    return msgs.sort((a, b) => Number(a.createdAt) - Number(b.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveFirestoreMessage(
  convId: string,
  uid: string,
  msg: ChatMessage,
): Promise<void> {
  const path = `conversations/${convId}/messages/${msg.id}`;
  try {
    await setDoc(doc(db, 'conversations', convId, 'messages', msg.id), {
      id: msg.id,
      ownerId: uid,
      role: msg.role,
      content: clampMessageContent(msg.content || ' '),
      language: msg.language,
      usedSearch: msg.usedSearch,
      sourceUrls: (msg.sourceUrls ?? []).slice(0, MAX_SOURCE_URLS),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAppSettings(): Promise<AppSettings | null> {
  const path = 'appSettings/global';
  try {
    const snap = await getDoc(doc(db, 'appSettings', 'global'));
    if (!snap.exists()) return null;
    return snap.data() as AppSettings;
  } catch {
    return null;
  }
}

export async function saveAppSettings(
  adminUid: string,
  settings: Omit<AppSettings, 'updatedBy' | 'updatedAt'>,
): Promise<void> {
  const path = 'appSettings/global';
  try {
    await setDoc(doc(db, 'appSettings', 'global'), {
      defaultSystemPrompt: settings.defaultSystemPrompt.slice(0, MAX_SYSTEM_PROMPT_LENGTH),
      allowRegistration: Boolean(settings.allowRegistration),
      enableSearchGrounding: Boolean(settings.enableSearchGrounding),
      enableVoiceMode: Boolean(settings.enableVoiceMode),
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminListUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminSetUserRole(
  targetUser: UserProfile,
  newRole: UserRole,
  adminUid: string,
): Promise<void> {
  const userPath = `users/${targetUser.uid}`;
  try {
    await updateDoc(doc(db, 'users', targetUser.uid), {
      role: newRole,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  const adminPath = `admins/${targetUser.uid}`;
  try {
    if (newRole === 'admin') {
      await setDoc(doc(db, 'admins', targetUser.uid), {
        uid: targetUser.uid,
        email: targetUser.email,
        grantedBy: adminUid,
        createdAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(doc(db, 'admins', targetUser.uid));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, adminPath);
  }
}

export async function adminSetUserActive(
  targetUid: string,
  isActive: boolean,
): Promise<void> {
  const userPath = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}
