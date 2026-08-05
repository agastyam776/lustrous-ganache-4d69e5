import React from 'react';
import { PageId } from '../types';

interface TopBarProps {
  title: string;
  streak: number;
  xp: number;
  avgBand: string;
  cefrLevel: string;
  onNavigate: (page: PageId) => void;
  onToggleSidebar: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  title,
  streak,
  xp,
  avgBand,
  cefrLevel,
  onNavigate,
  onToggleSidebar,
}) => {
  return (
    <>
      <button id="mob-menu" onClick={onToggleSidebar} aria-label="Toggle Navigation">
        ☰
      </button>
      <div className="topbar">
        <div className="topbar-title">{title}</div>
        <div className="topbar-pills">
          <div className="pill pill-streak" title="Daily Streak">
            🔥<span>{streak}</span>d
          </div>
          <div className="pill pill-xp" title="Total XP">
            ⚡<span>{xp}</span>XP
          </div>
          <div className="pill pill-band" title="Average Band Score">
            🎯<span>{avgBand}</span>
          </div>
          <div
            className="pill pill-level"
            style={{ cursor: 'pointer' }}
            onClick={() => onNavigate('cefr')}
            title="Estimated CEFR Level (Click for test)"
          >
            🌐<span>{cefrLevel}</span>
          </div>
        </div>
      </div>
    </>
  );
};
