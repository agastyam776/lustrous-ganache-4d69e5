import React, { useState, useEffect } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { auth, signInWithGoogle, logoutUser, loadHistoryFromFirestore, syncHistoryToFirestore } from '../lib/firebase';
import { HistoryItem } from '../types';
import { getHistory, saveHistory } from '../lib/storage';

interface AuthModalProps {
  onClose: () => void;
  onUserChange?: (user: User | null) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ onClose, onUserChange }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(auth.currentUser);
  const [loading, setLoading] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setCurrentUser(u);
      if (onUserChange) onUserChange(u);
      if (u) {
        // Sync local storage history to Firestore and merge cloud history
        const localItems = getHistory();
        if (localItems.length > 0) {
          await syncHistoryToFirestore(u.uid, localItems);
        }
        const cloudItems = await loadHistoryFromFirestore(u.uid);
        if (cloudItems.length > 0) {
          saveHistory(cloudItems);
        }
      }
    });
    return () => unsub();
  }, []);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setSyncStatus(null);
    try {
      const u = await signInWithGoogle();
      setSyncStatus('✅ Signed in successfully! Syncing score history with Firestore...');
      if (u) {
        const localItems = getHistory();
        if (localItems.length > 0) {
          await syncHistoryToFirestore(u.uid, localItems);
        }
      }
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err: any) {
      setSyncStatus(`Authentication failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await logoutUser();
      setSyncStatus('Signed out.');
      if (onUserChange) onUserChange(null);
    } catch (err: any) {
      setSyncStatus(`Sign out error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.75)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: 'var(--panel-hover)',
          borderRadius: '16px',
          border: '1px solid var(--line)',
          padding: '2rem',
          maxWidth: '440px',
          width: '100%',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
          color: 'var(--paper)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: 'var(--paper)' }}>
            🔥 Firebase Cloud Sync & Auth
          </h3>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--muted)',
              fontSize: '1.5rem',
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>

        {currentUser ? (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem', padding: '1rem', backgroundColor: 'var(--panel)', borderRadius: '12px' }}>
              {currentUser.photoURL ? (
                <img
                  src={currentUser.photoURL}
                  alt={currentUser.displayName || 'User'}
                  style={{ width: '48px', height: '48px', borderRadius: '50%' }}
                />
              ) : (
                <div
                  style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '50%',
                    backgroundColor: 'var(--voice-dim)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 'bold',
                    fontSize: '1.25rem',
                  }}
                >
                  {(currentUser.displayName || currentUser.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <div>
                <div style={{ fontWeight: 600, fontSize: '1rem' }}>
                  {currentUser.displayName || 'Signed In Candidate'}
                </div>
                <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
                  {currentUser.email}
                </div>
              </div>
            </div>

            <p style={{ fontSize: '0.9rem', color: 'var(--paper-dim)', lineHeight: 1.5, marginBottom: '1.5rem' }}>
              Your test results, band scores, and progress history are automatically backed up to Firestore.
            </p>

            {syncStatus && (
              <div style={{ padding: '0.75rem', borderRadius: '8px', backgroundColor: 'var(--panel)', color: 'var(--signal)', fontSize: '0.85rem', marginBottom: '1rem' }}>
                {syncStatus}
              </div>
            )}

            <button
              className="btn btn-secondary"
              onClick={handleSignOut}
              disabled={loading}
              style={{ width: '100%', padding: '0.75rem' }}
            >
              Sign Out
            </button>
          </div>
        ) : (
          <div>
            <p style={{ fontSize: '0.95rem', color: 'var(--paper-dim)', lineHeight: 1.5, marginBottom: '1.5rem' }}>
              Sign in with your Google account to enable cloud persistence across devices, sync your IELTS & AMCAT scores to Firestore, and keep your progress safe.
            </p>

            <button
              onClick={handleGoogleSignIn}
              disabled={loading}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.75rem',
                backgroundColor: '#ffffff',
                color: 'var(--panel)',
                border: 'none',
                borderRadius: '10px',
                padding: '0.85rem',
                fontSize: '1rem',
                fontWeight: 600,
                cursor: loading ? 'wait' : 'pointer',
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                marginBottom: '1rem',
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.15C3.26 21.3 7.37 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.25-.72-.38-1.49-.38-2.24s.13-1.52.38-2.24V6.61H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.39l3.99-3.15z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.37 0 3.26 2.7 1.29 6.61l3.99 3.15c.95-2.85 3.6-4.96 6.72-4.96z"
                />
              </svg>
              {loading ? 'Signing in...' : 'Sign in with Google'}
            </button>

            {syncStatus && (
              <div style={{ padding: '0.75rem', borderRadius: '8px', backgroundColor: 'var(--panel)', color: 'var(--danger)', fontSize: '0.85rem' }}>
                {syncStatus}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
