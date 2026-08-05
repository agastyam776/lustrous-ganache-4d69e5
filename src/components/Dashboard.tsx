import React, { useState, useEffect } from 'react';
import { HistoryItem, PageId } from '../types';
import { cefrFromScore, computeProfileScore, getHistory } from '../lib/storage';
import { askAI } from '../lib/ai';
import { generateProgressReport } from '../lib/report';

interface DashboardProps {
  targetBand: string;
  history: HistoryItem[];
  xp: number;
  sessions: number;
  apiKey: string;
  onNavigate: (page: PageId) => void;
  onClearHistory: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  targetBand,
  history,
  xp,
  sessions,
  apiKey,
  onNavigate,
  onClearHistory,
}) => {
  const [tip, setTip] = useState<{ topic: string; text: string } | null>(null);
  const [loadingTip, setLoadingTip] = useState<boolean>(false);
  const [downloadingPdf, setDownloadingPdf] = useState<boolean>(false);

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      await generateProgressReport(apiKey, targetBand);
    } catch (e: any) {
      alert('Error generating report: ' + e.message);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const fetchTip = async () => {
    setLoadingTip(true);
    try {
      const skills = [
        'Writing Task 2',
        'Speaking Part 2',
        'Reading True/False/NG',
        'Listening Section 4',
        'Vocabulary for Band 8',
        'Coherence and Cohesion',
      ];
      const skill = skills[Math.floor(Math.random() * skills.length)];
      const res = await askAI(
        [
          {
            role: 'user',
            content: `Give one powerful, specific, actionable IELTS tip for ${skill}. Make it band ${targetBand} focused. Keep it under 70 words. Output plain text.`,
          },
        ],
        apiKey
      );
      setTip({ topic: skill, text: res });
    } catch {
      setTip({
        topic: 'Coherence & Cohesion',
        text: 'Use cohesive devices like "Furthermore", "Nevertheless", and "Consequently" naturally to structure your argument and reach Band 8.',
      });
    } finally {
      setLoadingTip(false);
    }
  };

  useEffect(() => {
    fetchTip();
  }, []);

  const writingScores = history
    .filter((s) => s.type.includes('Writing') && s.band)
    .map((s) => s.band!);
  const speakingScores = history
    .filter((s) => s.type.includes('Speaking') && s.band)
    .map((s) => s.band!);

  const bestWriting = writingScores.length ? Math.max(...writingScores).toFixed(1) : '—';
  const bestSpeaking = speakingScores.length ? Math.max(...speakingScores).toFixed(1) : '—';

  const profileScore = computeProfileScore();
  const profileBand = profileScore != null ? cefrFromScore(profileScore) : null;

  // Breakdown by module
  const byType: Record<string, number[]> = {};
  history
    .filter((e) => e.score100 != null)
    .forEach((e) => {
      if (!byType[e.type]) byType[e.type] = [];
      byType[e.type].push(e.score100!);
    });

  // Weak-Area Auto-Suggest Calculation
  let lowestSkillKey = '';
  let lowestSkillAvg = 100;
  Object.keys(byType).forEach((k) => {
    const avg = Math.round(byType[k].reduce((a, b) => a + b, 0) / byType[k].length);
    if (avg < lowestSkillAvg) {
      lowestSkillAvg = avg;
      lowestSkillKey = k;
    }
  });

  const getPageIdForSkill = (skill: string): PageId => {
    if (skill.toLowerCase().includes('grammar')) return 'posLab';
    if (skill.toLowerCase().includes('idiom')) return 'idiomLab';
    if (skill.toLowerCase().includes('speaking') || skill.toLowerCase().includes('pronunciation')) return 'pronunciation';
    if (skill.toLowerCase().includes('chat') || skill.toLowerCase().includes('interview')) return 'workplace';
    if (skill.toLowerCase().includes('vocab')) return 'vocabulary';
    return 'amcat';
  };

  // Achievement Badges
  const badges = [
    { id: 'first_session', title: '🚀 First Step', desc: 'Completed 1 practice session', unlocked: sessions >= 1 },
    { id: 'xp_500', title: '⚡ XP Hunter', desc: 'Earned 500+ XP', unlocked: xp >= 500 },
    { id: 'call_sim', title: '🎧 Voice Specialist', desc: 'Practiced BPO Call Simulator', unlocked: history.some((h) => h.type.includes('Call') || h.type.includes('Voice')) },
    { id: 'pron_pro', title: '🎙️ Pronunciation Pro', desc: 'Scored 80%+ on Pronunciation Drills', unlocked: history.some((h) => h.type.includes('Pronunciation') && (h.score100 ?? 0) >= 80) },
    { id: 'high_band', title: '🏆 Band 7+ Achiever', desc: 'Achieved Band 7.0 or higher', unlocked: (bestWriting !== '—' && parseFloat(bestWriting) >= 7.0) || (bestSpeaking !== '—' && parseFloat(bestSpeaking) >= 7.0) },
    { id: 'workplace_pro', title: '💼 Career Ready', desc: 'Completed a Workplace Hub exercise', unlocked: history.some((h) => h.type.includes('Chat') || h.type.includes('Interview') || h.type.includes('Salary')) },
  ];

  return (
    <div className="page active">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div className="page-title">Welcome back 👋</div>
          <div className="page-subtitle">
            Track your IELTS progress. Target: Band <span>{targetBand}</span>
          </div>
        </div>
        <button
          className="btn btn-primary"
          disabled={downloadingPdf}
          onClick={handleDownloadPdf}
          style={{ alignSelf: 'center' }}
        >
          {downloadingPdf ? '⏳ Generating Report...' : '📄 Download Progress Report'}
        </button>
      </div>

      <div className="stats-row">
        <div className="scard">
          <div className="scard-icon">📝</div>
          <div className="scard-val">{sessions}</div>
          <div className="scard-key">Sessions</div>
        </div>
        <div className="scard">
          <div className="scard-icon">✍️</div>
          <div className="scard-val">{bestWriting}</div>
          <div className="scard-key">Best Writing</div>
        </div>
        <div className="scard">
          <div className="scard-icon">🗣️</div>
          <div className="scard-val">{bestSpeaking}</div>
          <div className="scard-key">Best Speaking</div>
        </div>
        <div className="scard">
          <div className="scard-icon">⚡</div>
          <div className="scard-val">{xp}</div>
          <div className="scard-key">Total XP</div>
        </div>
      </div>

      {/* Weak-Area Auto-Suggest & Daily Challenge */}
      <div className="card" style={{ border: '1px solid var(--signal)', backgroundColor: 'var(--ink-2)' }}>
        <div className="card-header">
          <div className="card-title">🔥 Daily Challenge &amp; AI Weak-Area Auto-Suggest</div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem', marginTop: '0.5rem' }}>
          <div style={{ backgroundColor: 'var(--panel-hover)', padding: '1rem', borderRadius: '0.5rem', borderLeft: '4px solid var(--signal)' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--signal)', fontWeight: 700, textTransform: 'uppercase' }}>
              🎯 Recommended Priority Focus
            </div>
            {lowestSkillKey ? (
              <div style={{ marginTop: '0.25rem' }}>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--paper)' }}>
                  Weakest Skill: <span style={{ color: 'var(--danger)' }}>{lowestSkillKey}</span> (Avg: {lowestSkillAvg}%)
                </div>
                <p style={{ fontSize: '0.8rem', color: 'var(--muted)', margin: '0.25rem 0 0.5rem 0' }}>
                  Boosting this skill will yield the highest jump in your combined CEFR rating.
                </p>
                <button className="btn btn-primary btn-sm" onClick={() => onNavigate(getPageIdForSkill(lowestSkillKey))}>
                  Practice {lowestSkillKey} Now →
                </button>
              </div>
            ) : (
              <div style={{ fontSize: '0.85rem', color: 'var(--muted)', marginTop: '0.25rem' }}>
                Complete 2-3 exercises across modules to enable automated weak-area detection.
              </div>
            )}
          </div>

          <div style={{ backgroundColor: 'var(--panel-hover)', padding: '1rem', borderRadius: '0.5rem', borderLeft: '4px solid var(--success)' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--success)', fontWeight: 700, textTransform: 'uppercase' }}>
              ⚡ Daily Goal Progress (+150 XP)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginTop: '0.5rem', fontSize: '0.82rem', color: 'var(--paper-dim)' }}>
              <div>{sessions >= 1 ? '✅' : '⚪'} Complete 1 practice exercise ({sessions}/1)</div>
              <div>{history.some((h) => h.type.includes('Pronunciation')) ? '✅' : '⚪'} Complete 1 Pronunciation Drill</div>
              <div>{history.some((h) => h.type.includes('Grammar') || h.type.includes('Idiom')) ? '✅' : '⚪'} Practice Grammar or Idioms Lab</div>
            </div>
          </div>
        </div>
      </div>

      {/* Achievement Badges */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">🏅 Achievement Badges</div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', marginTop: '0.5rem' }}>
          {badges.map((b) => (
            <div
              key={b.id}
              style={{
                backgroundColor: b.unlocked ? 'var(--panel)' : 'var(--ink-2)',
                border: `1px solid ${b.unlocked ? 'var(--signal)' : 'var(--panel-hover)'}`,
                padding: '0.75rem',
                borderRadius: '0.5rem',
                opacity: b.unlocked ? 1 : 0.5,
              }}
            >
              <div style={{ fontSize: '1.1rem', fontWeight: 700, color: b.unlocked ? 'var(--paper)' : 'var(--subtle)' }}>
                {b.title}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: '0.2rem' }}>{b.desc}</div>
              <div style={{ fontSize: '0.7rem', color: b.unlocked ? 'var(--success)' : 'var(--subtle)', marginTop: '0.4rem', fontWeight: 700 }}>
                {b.unlocked ? 'UNLOCKED' : 'LOCKED'}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card card-glow">
        <div className="card-header">
          <div className="card-title">🌐 Your Overall English Level</div>
          <button className="btn btn-outline btn-sm" onClick={() => onNavigate('cefr')}>
            Take Full CEFR Test →
          </button>
        </div>
        {profileScore == null ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', textAlign: 'center', padding: '1rem' }}>
            Complete any test or exercise — AMCAT, CEFR test, Grammar Lab, Vocab Sprint — to see your estimated level here.
          </p>
        ) : (
          <div>
            <div className="level-widget">
              <div className="level-widget-score" style={{ color: profileBand?.color }}>
                {profileScore}
              </div>
              <div style={{ flex: 1, minWidth: 200 }}>
                <div className="cefr-badge" style={{ color: profileBand?.color, background: profileBand?.bg }}>
                  {profileBand?.label}{' '}
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    · {profileBand?.desc}
                  </span>
                </div>
                <div className="cefr-gauge-wrap">
                  <div className="cefr-gauge">
                    <div className="cefr-seg cefr-seg-a1"></div>
                    <div className="cefr-seg cefr-seg-a2"></div>
                    <div className="cefr-seg cefr-seg-b1"></div>
                    <div className="cefr-seg cefr-seg-b2"></div>
                    <div className="cefr-seg cefr-seg-c1"></div>
                    <div className="cefr-seg cefr-seg-c2"></div>
                    <div className="cefr-marker" style={{ left: `${profileScore}%` }}></div>
                  </div>
                  <div className="cefr-labels">
                    <span>A1</span>
                    <span>A2</span>
                    <span>B1</span>
                    <span>B2</span>
                    <span>C1</span>
                    <span>C2</span>
                  </div>
                </div>
              </div>
            </div>

            {Object.keys(byType).length > 0 && (
              <div style={{ marginTop: '1rem' }}>
                <div className="bc-name" style={{ marginBottom: '0.4rem' }}>
                  Contributing Scores
                </div>
                {Object.keys(byType)
                  .slice(0, 6)
                  .map((k) => {
                    const avg = Math.round(
                      byType[k].reduce((a, b) => a + b, 0) / byType[k].length
                    );
                    const color =
                      avg >= 80 ? 'var(--green)' : avg >= 50 ? 'var(--yellow)' : 'var(--red)';
                    return (
                      <div className="skill-contrib-row" key={k}>
                        <span>{k}</span>
                        <span
                          style={{
                            fontFamily: "'JetBrains Mono', monospace",
                            fontWeight: 700,
                            color,
                          }}
                        >
                          {avg}%
                        </span>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">💡 Today's IELTS Tip</div>
          <button className="btn btn-outline btn-sm" onClick={fetchTip}>
            ↻ New Tip
          </button>
        </div>
        {loadingTip ? (
          <div className="loading-state">
            <div className="spin spin-lg"></div>
            <p>Generating tip...</p>
          </div>
        ) : tip ? (
          <div className="tip-box">
            <div className="tip-type">💡 IELTS Tip — {tip.topic}</div>
            <div className="tip-text">{tip.text}</div>
            <div className="tip-src">AI Trainer · Band {targetBand} Target</div>
          </div>
        ) : null}
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">📊 Recent Sessions</div>
          {history.length > 0 && (
            <button className="btn btn-outline btn-sm" onClick={onClearHistory}>
              Clear
            </button>
          )}
        </div>
        {!history.length ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', textAlign: 'center', padding: '1rem' }}>
            Start practising to see history here.
          </p>
        ) : (
          <table className="htable">
            <thead>
              <tr>
                <th>Date</th>
                <th>Module</th>
                <th>Band / Score</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {history.slice(0, 10).map((s, idx) => (
                <tr key={idx}>
                  <td>{s.date}</td>
                  <td>
                    <span className="tag tag-blue">{s.type}</span>
                  </td>
                  <td
                    style={{
                      color: 'var(--blue2)',
                      fontFamily: "'Syne', sans-serif",
                      fontWeight: 700,
                    }}
                  >
                    {s.band ? s.band : s.score100 != null ? `${s.score100}%` : '—'}
                  </td>
                  <td style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>{s.notes || ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
