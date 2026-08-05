import React, { useState, useEffect } from 'react';
import { PageId } from '../types';
import { User, onAuthStateChanged } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { AuthModal } from './AuthModal';

interface SidebarProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  avgBand: string;
  xp: number;
  isOpen: boolean;
  modelName: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentPage,
  onNavigate,
  avgBand,
  xp,
  isOpen,
  modelName,
}) => {
  const [currentUser, setCurrentUser] = useState<User | null>(auth.currentUser);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setCurrentUser(u));
    return () => unsub();
  }, []);
  const navItems: Array<{
    id: PageId;
    label: string;
    icon: string;
    group?: string;
    badge?: string;
    isNew?: boolean;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: '📊', group: 'Main' },
    { id: 'voice', label: 'Voice AI Chat', icon: '🎙️', isNew: true },
    { id: 'amcat', label: 'AMCAT-Style Test', icon: '🎯', group: 'Employability Test', isNew: true },
    { id: 'cefr', label: 'CEFR Level Test', icon: '🌐', group: 'Level Assessment', isNew: true },
    { id: 'writing', label: 'Writing', icon: '✍️', group: 'IELTS Modules', badge: 'T1+T2' },
    { id: 'speaking', label: 'Speaking', icon: '🗣️' },
    { id: 'reading', label: 'Reading', icon: '📖' },
    { id: 'listening', label: 'Listening', icon: '👂' },
    { id: 'vocabulary', label: 'Vocabulary & Collocations', icon: '📚', group: 'Skills Lab' },
    { id: 'grammar', label: 'Grammar Fix', icon: '🔍' },
    { id: 'posLab', label: 'Parts of Speech', icon: '🏷️', isNew: true },
    { id: 'tenseLab', label: 'Tenses', icon: '⏰', isNew: true },
    { id: 'idiomLab', label: 'Idioms & Phrasal Verbs', icon: '💬', isNew: true },
    { id: 'pronunciation', label: 'Pronunciation & Accent', icon: '🎙️', isNew: true },
    { id: 'workplace', label: 'Job & Workplace Hub', icon: '💼', group: 'Workplace & Career', isNew: true },
    { id: 'knowledgeBase', label: 'AI Knowledge Base', icon: '📚', isNew: true },
    { id: 'paraphrase', label: 'Paraphrase', icon: '🔄', group: 'Tools' },
    { id: 'dictionary', label: 'AI Dictionary', icon: '📖' },
    { id: 'callsim', label: 'Call Simulator', icon: '📞', isNew: true },
    { id: 'mock', label: 'Mock Test', icon: '🎯', group: 'More' },
    { id: 'tips', label: 'Daily Tips', icon: '💡' },
    { id: 'settings', label: 'Settings', icon: '⚙️' },
  ];

  let currentGroup = '';

  return (
    <aside
      id="sidebar"
      className={isOpen ? 'open' : ''}
    >
      <div className="logo-area">
        <div className="logo-mark">SPEAKIFY</div>
        <div className="logo-sub">IELTS AI Trainer · Multi-Model</div>
        <div className="ai-status">
          <div className="ai-dot"></div>
          <span className="ai-dot-label">AI Ready</span>
        </div>
        <div className="signal-strip" aria-hidden="true">
          <div className="wave-bar"></div>
          <div className="wave-bar"></div>
          <div className="wave-bar"></div>
          <div className="wave-bar"></div>
          <div className="wave-bar"></div>
        </div>
      </div>

      <div style={{ overflowY: 'auto', flex: 1, paddingBottom: '1rem' }}>
        {navItems.map((item) => {
          const showGroup = item.group && item.group !== currentGroup;
          if (showGroup) currentGroup = item.group!;

          return (
            <React.Fragment key={item.id}>
              {showGroup && <div className="nav-group-label">{item.group}</div>}
              <button
                className={`nav-btn ${currentPage === item.id ? 'active' : ''}`}
                onClick={() => onNavigate(item.id)}
              >
                <span className="ni">{item.icon}</span>
                {item.label}
                {item.isNew && <span className="nbadge nbadge-new">NEW</span>}
                {item.badge && !item.isNew && <span className="nbadge">{item.badge}</span>}
              </button>
            </React.Fragment>
          );
        })}
      </div>

      <div className="sidebar-bottom">
        <div className="mini-stats">
          <div className="mstat">
            <div className="mstat-val">{avgBand}</div>
            <div className="mstat-key">Avg Band</div>
          </div>
          <div className="mstat">
            <div className="mstat-val">{xp}</div>
            <div className="mstat-key">XP</div>
          </div>
        </div>
        <div className="api-indicator" onClick={() => onNavigate('settings')}>
          <div className="ai-dot"></div>
          <span>{modelName || 'Gemini 3.5 Flash / Pro'}</span>
        </div>

        <button
          onClick={() => setShowAuthModal(true)}
          style={{
            width: '100%',
            marginTop: '0.5rem',
            padding: '0.5rem 0.75rem',
            borderRadius: '8px',
            backgroundColor: currentUser ? 'var(--panel-hover)' : 'var(--signal)',
            color: currentUser ? 'var(--paper)' : 'var(--ink)',
            border: currentUser ? '1px solid var(--line)' : 'none',
            fontSize: '0.85rem',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
          }}
        >
          <span>{currentUser ? '👤 Cloud Sync Active' : '🔑 Cloud Login / Sync'}</span>
        </button>
      </div>

      {showAuthModal && (
        <AuthModal onClose={() => setShowAuthModal(false)} />
      )}
    </aside>
  );
};
