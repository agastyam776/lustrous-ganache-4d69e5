import React, { useState } from 'react';
import { HistoryItem } from '../types';
import { getHistory, getGrammarProgress, computeProfileScore, cefrFromScore } from '../lib/storage';
import { generateProgressReport } from '../lib/report';

interface SettingsProps {
  apiKey: string;
  onSaveApiKey: (key: string) => void;
  model: string;
  onSaveModel: (model: string) => void;
  targetBand: string;
  onSaveTargetBand: (band: string) => void;
  onClearAllData: () => void;
  history?: HistoryItem[];
  xp?: number;
  streak?: number;
  avgBand?: string;
  cefrLevel?: string;
}

export const Settings: React.FC<SettingsProps> = ({
  apiKey,
  onSaveApiKey,
  model,
  onSaveModel,
  targetBand,
  onSaveTargetBand,
  onClearAllData,
  history,
  xp,
  streak,
  avgBand,
  cefrLevel,
}) => {
  const [inputKey, setInputKey] = useState(apiKey);
  const [inputModel, setInputModel] = useState(model);
  const [inputBand, setInputBand] = useState(targetBand);
  const [micTestResult, setMicTestResult] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const handleDownloadPdfReport = async () => {
    setDownloadingPdf(true);
    try {
      await generateProgressReport(apiKey, inputBand || targetBand);
      setExportStatus('✅ Formal PDF Progress Report generated & downloaded successfully!');
    } catch (err: any) {
      alert('Error generating PDF report: ' + err.message);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const displayHistory = history && history.length ? history : getHistory();
  const grammarProgress = getGrammarProgress();
  const grammarCount = Object.keys(grammarProgress).length;
  const profileScore = computeProfileScore();
  const displayCefr =
    cefrLevel && cefrLevel !== '—'
      ? cefrLevel
      : profileScore != null
      ? cefrFromScore(profileScore).label
      : '—';

  const handleSave = () => {
    onSaveApiKey(inputKey);
    onSaveModel(inputModel);
    onSaveTargetBand(inputBand);
    alert('Settings saved successfully!');
  };

  const testMicrophoneAccess = async () => {
    setMicTestResult('Requesting microphone access...');
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      setMicTestResult(
        '⚠️ Microphone access requires HTTPS or localhost. This page is on an HTTP connection, so the browser blocks the microphone. Use typed answers as fallback.'
      );
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicTestResult('🚫 This browser does not support microphone access.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      const srSupported = 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
      setMicTestResult(
        `✅ Microphone access granted! ${
          srSupported
            ? 'Speech recognition is fully supported.'
            : 'Browser lacks SpeechRecognition API — typed answer fallbacks will be used.'
        }`
      );
    } catch (err: any) {
      setMicTestResult(`🚫 Microphone error: ${err.message || 'Permission denied'}`);
    }
  };

  const handleDownloadJSON = () => {
    const reportData = {
      exportDate: new Date().toISOString(),
      appName: 'SPEAKIFY IELTS AI Coach',
      exportFormatVersion: '1.0',
      userProfile: {
        targetBand: inputBand || targetBand || '7.0',
        totalXp: xp ?? 0,
        currentStreakDays: streak ?? 1,
        averageIeltsBand: avgBand || 'N/A',
        overallProfileScore: profileScore != null ? profileScore : 'N/A',
        estimatedCefrLevel: displayCefr,
        totalSessionsCompleted: displayHistory.length,
      },
      grammarProgress: grammarProgress,
      sessionHistory: displayHistory.map((item) => ({
        date: item.date,
        type: item.type,
        band: item.band ?? null,
        score100: item.score100 ?? null,
        notes: item.notes || '',
      })),
    };

    const jsonContent = JSON.stringify(reportData, null, 2);
    const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `speakify_progress_report_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setExportStatus('✅ Full progress report exported successfully as JSON!');
  };

  const handleDownloadCSV = () => {
    if (!displayHistory.length) {
      alert('No historical session data found to export.');
      return;
    }

    const escapeCsvField = (field: string | number | null | undefined): string => {
      if (field == null) return '""';
      const str = String(field).replace(/"/g, '""');
      return `"${str}"`;
    };

    const headers = ['Date', 'Module / Exercise', 'IELTS Band', 'Normalized Score (0-100)', 'Feedback & Notes'];
    const rows = displayHistory.map((item) => [
      escapeCsvField(item.date),
      escapeCsvField(item.type),
      escapeCsvField(item.band != null ? item.band : 'N/A'),
      escapeCsvField(item.score100 != null ? item.score100 : 'N/A'),
      escapeCsvField(item.notes || 'No notes recorded'),
    ]);

    const csvContent = [headers.map((h) => `"${h}"`).join(','), ...rows.map((r) => r.join(','))].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `speakify_session_history_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setExportStatus('✅ Session history exported successfully as CSV!');
  };

  return (
    <div className="page active">
      <div className="page-header">
        <div className="page-title">⚙️ Settings</div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">🔑 API &amp; Model Configuration</div>
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
          By default, SPEAKIFY uses the automatic server-side Gemini API key. If you wish to use a custom Groq API key, paste it below.
        </p>

        <label className="field-label">Custom Groq API Key (Optional)</label>
        <input
          className="input-field"
          type="password"
          placeholder="gsk_..."
          style={{ marginBottom: '0.8rem' }}
          value={inputKey}
          onChange={(e) => setInputKey(e.target.value)}
        />

        <label className="field-label">Model Alias (For Groq Requests)</label>
        <select
          className="sel-input"
          style={{ width: '100%', marginBottom: '0.8rem' }}
          value={inputModel}
          onChange={(e) => setInputModel(e.target.value)}
        >
          <option value="llama-3.3-70b-versatile">Llama 3.3 · 70B Versatile</option>
          <option value="llama-3.1-8b-instant">Llama 3.1 · 8B Instant</option>
          <option value="mixtral-8x7b-32768">Mixtral · 8x7B</option>
          <option value="gemma2-9b-it">Gemma 2 · 9B</option>
        </select>

        <label className="field-label">Target IELTS Band</label>
        <select
          className="sel-input"
          style={{ width: '100%', marginBottom: '1rem' }}
          value={inputBand}
          onChange={(e) => setInputBand(e.target.value)}
        >
          <option value="6.0">6.0 Competent</option>
          <option value="6.5">6.5 Good</option>
          <option value="7.0">7.0 Advanced</option>
          <option value="7.5">7.5 Proficient</option>
          <option value="8.0">8.0 Very Good</option>
          <option value="8.5">8.5 Expert</option>
        </select>

        <button className="btn btn-primary" onClick={handleSave}>
          Save Settings
        </button>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">🎤 Microphone Diagnostic Check</div>
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
          Test your browser's microphone permissions for Voice AI, AMCAT, and CEFR speaking exercises.
        </p>
        <button className="btn btn-outline" style={{ marginTop: '0.7rem' }} onClick={testMicrophoneAccess}>
          🎤 Test Microphone Access
        </button>
        {micTestResult && (
          <div className="ai-box" style={{ marginTop: '0.8rem' }}>
            {micTestResult}
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">📊 Progress Report &amp; Data Export</div>
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
          Download your complete historical session logs, profile analytics, XP breakdown, and grammar module achievements for personal records or offline review.
        </p>

        <div
          className="mini-stats"
          style={{
            gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))',
            gap: '0.6rem',
            marginBottom: '1rem',
          }}
        >
          <div className="mstat">
            <div className="mstat-val">{displayHistory.length}</div>
            <div className="mstat-key">Sessions</div>
          </div>
          <div className="mstat">
            <div className="mstat-val">{avgBand || '—'}</div>
            <div className="mstat-key">Avg Band</div>
          </div>
          <div className="mstat">
            <div className="mstat-val">{displayCefr}</div>
            <div className="mstat-key">CEFR Level</div>
          </div>
          <div className="mstat">
            <div className="mstat-val">{xp ?? 0}</div>
            <div className="mstat-key">Total XP</div>
          </div>
          <div className="mstat">
            <div className="mstat-val">{grammarCount}</div>
            <div className="mstat-key">Grammar Topics</div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button className="btn btn-primary" disabled={downloadingPdf} onClick={handleDownloadPdfReport}>
            {downloadingPdf ? '⏳ Generating PDF...' : '📄 Download Progress Report (PDF)'}
          </button>
          <button className="btn btn-secondary" onClick={handleDownloadJSON}>
            📥 Download Report (JSON)
          </button>
          <button className="btn btn-secondary" onClick={handleDownloadCSV}>
            📊 Download Session History (CSV)
          </button>
        </div>

        {exportStatus && (
          <div
            className="ai-box"
            style={{
              marginTop: '0.8rem',
              color: 'var(--success)',
              borderColor: 'var(--success-dim)',
              backgroundColor: 'rgba(6, 78, 59, 0.2)',
            }}
          >
            {exportStatus}
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">🗑️ Reset Application Data</div>
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
          Clear all saved progress, session history, XP, and streak data.
        </p>
        <button className="btn btn-outline" style={{ marginTop: '0.8rem', borderColor: 'var(--red)', color: 'var(--red)' }} onClick={onClearAllData}>
          Clear All Local Data
        </button>
      </div>
    </div>
  );
};
