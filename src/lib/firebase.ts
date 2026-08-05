import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  collection,
  query,
  where,
  getDocs,
  addDoc,
  Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { HistoryItem } from '../types';

let app: FirebaseApp;
if (!getApps().length) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApp();
}

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// Custom database ID support if configured
export const db: Firestore = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);

// Auth Helpers
export const signInWithGoogle = async () => {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    if (result.user) {
      await syncUserProfile(result.user);
    }
    return result.user;
  } catch (error: any) {
    console.error('Google Sign-In Error:', error);
    throw error;
  }
};

export const logoutUser = async () => {
  return await signOut(auth);
};

export const syncUserProfile = async (user: User) => {
  if (!user) return;
  const userRef = doc(db, 'users', user.uid);
  const snap = await getDoc(userRef);

  if (!snap.exists()) {
    await setDoc(userRef, {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName || user.email?.split('@')[0] || 'User',
      photoURL: user.photoURL || '',
      targetBand: '7.0',
      createdAt: new Date().toISOString(),
    });
  }
};

// Firestore History Sync
export const syncHistoryToFirestore = async (userId: string, history: HistoryItem[]) => {
  try {
    for (const item of history) {
      const itemId = item.id || ('hist_' + Math.random().toString(36).substring(2, 9));
      const historyRef = doc(db, 'history', itemId);
      await setDoc(historyRef, {
        ...item,
        id: itemId,
        userId,
      }, { merge: true });
    }
  } catch (err) {
    console.warn('Error syncing history to Firestore:', err);
  }
};

export const loadHistoryFromFirestore = async (userId: string): Promise<HistoryItem[]> => {
  try {
    const q = query(collection(db, 'history'), where('userId', '==', userId));
    const querySnapshot = await getDocs(q);
    const items: HistoryItem[] = [];
    querySnapshot.forEach((docSnap) => {
      items.push(docSnap.data() as HistoryItem);
    });
    return items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  } catch (err) {
    console.warn('Error loading history from Firestore:', err);
    return [];
  }
};

// Firestore Knowledge Base Sync
export const syncKBDocToFirestore = async (userId: string, docData: any) => {
  try {
    const kbRef = doc(db, 'knowledge_base', docData.id);
    await setDoc(kbRef, {
      ...docData,
      userId,
    }, { merge: true });
  } catch (err) {
    console.warn('Error saving KB document to Firestore:', err);
  }
};

export const loadKBDocsFromFirestore = async (userId: string) => {
  try {
    const q = query(collection(db, 'knowledge_base'), where('userId', '==', userId));
    const querySnapshot = await getDocs(q);
    const docsArr: any[] = [];
    querySnapshot.forEach((docSnap) => {
      docsArr.push(docSnap.data());
    });
    return docsArr.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err) {
    console.warn('Error loading KB docs from Firestore:', err);
    return [];
  }
};
