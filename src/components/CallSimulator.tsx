import React, { useState } from 'react';
import { askAI, askAIJSON } from '../lib/ai';

interface CallSimulatorProps {
  apiKey: string;
  onRecordResult: (type: string, band: number | null, notes: string, score100?: number) => void;
}

const CALL_SCENARIOS = [
  { id: 'billing', name: 'Billing Dispute', icon: '💳', desc: 'A customer is disputing an unexpected charge on their bill.' },
  { id: 'angry', name: 'Angry Customer', icon: '😠', desc: 'A frustrated customer is calling about a repeated, unresolved issue.' },
  { id: 'tech', name: 'Technical Support', icon: '🖥️', desc: 'A customer needs help troubleshooting a product that is not working.' },
  { id: 'refund', name: 'Refund Request', icon: '💰', desc: 'A customer wants a refund for a recent purchase.' },
  { id: 'inquiry', name: 'Product Inquiry', icon: '🛍️', desc: 'A potential customer has questions before buying a plan.' },
  { id: 'retention', name: 'Retention Call', icon: '🔄', desc: 'A customer wants to cancel their subscription and needs to be retained.' },
];

export const CallSimulator: React.FC<CallSimulatorProps> = ({ apiKey, onRecordResult }) => {
  const [selectedScenario, setSelectedScenario] = useState<typeof CALL_SCENARIOS[0] | null>(null);
  const [history, setHistory] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [qaReport, setQaReport] = useState<any>(null);

  const startScenario = async (sc: typeof CALL_SCENARIOS[0]) => {
    setSelectedScenario(sc);
    setHistory([]);
    setQaReport(null);
    setLoading(true);

    const randomSeed = Math.floor(Math.random() * 100000);
    const names = ['Sarah', 'David', 'Elena', 'Marcus', 'Priya', 'Alexander', 'Chloe', 'Liam'];
    const callerName = names[Math.floor(Math.random() * names.length)];

    try {
      const opening = await askAI(
        [
          {
            role: 'user',
            content: `Role-play as a real customer named ${callerName} calling support. Scenario: ${sc.desc}. Random seed #${randomSeed}. Speak naturally, unscripted, expressing your concern in 1-2 emotional or conversational sentences as a real human caller.`,
          },
        ],
        apiKey,
        { temperature: 0.95 }
      );

      setHistory([{ role: 'assistant', content: opening }]);
    } catch (e: any) {
      alert(`Error starting call: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  const sendAgentReply = async () => {
    if (!inputText.trim() || !selectedScenario) return;

    const newHistory = [...history, { role: 'user' as const, content: inputText }];
    setHistory(newHistory);
    setInputText('');
    setLoading(true);

    try {
      const sysPrompt = `You are role-playing as a customer in a customer support call. Scenario: ${selectedScenario.desc}. Stay in character as a customer. Respond naturally in 1-3 sentences.`;

      const reply = await askAI(
        [{ role: 'system', content: sysPrompt }, ...newHistory],
        apiKey,
        { temperature: 0.85 }
      );

      setHistory([...newHistory, { role: 'assistant', content: reply }]);
    } catch (e: any) {
      alert(`Error: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  const endCallAndAudit = async () => {
    if (!selectedScenario || !history.length) return;
    setLoading(true);

    const transcript = history.map((h) => `${h.role === 'user' ? 'Agent' : 'Customer'}: ${h.content}`).join('\n');

    try {
      const report = await askAIJSON<{
        score: number;
        professionalism: string;
        empathy: string;
        resolution: string;
        english: string;
        tips: string;
      }>(
        [
          {
            role: 'user',
            content: `Audit this customer support call transcript. Score the AGENT 0-100 on professionalism, empathy, resolution, and English clarity. Return JSON: {"score":85,"professionalism":"...","empathy":"...","resolution":"...","english":"...","tips":"..."}\n\nTranscript:\n${transcript}`,
          },
        ],
        apiKey
      );

      setQaReport(report);
      onRecordResult(`Call Simulator: ${selectedScenario.name}`, null, `Call QA Score: ${report.score}/100`, report.score);
    } catch (e: any) {
      alert(`Error auditing call: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  if (!selectedScenario) {
    return (
      <div className="page active">
        <div className="page-header">
          <div className="page-title">📞 Call Simulator</div>
          <div className="page-subtitle">
            Practice real BPO customer support calls. Pick a scenario, handle the customer (AI), and receive a quality-audit score.
          </div>
        </div>

        <div className="topic-grid">
          {CALL_SCENARIOS.map((sc) => (
            <div key={sc.id} className="topic-card" onClick={() => startScenario(sc)}>
              <div className="topic-card-icon">{sc.icon}</div>
              <div className="topic-card-name">{sc.name}</div>
              <div className="topic-card-formula">{sc.desc}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="page active">
      <button className="btn btn-outline btn-sm" onClick={() => setSelectedScenario(null)}>
        ← Back to Scenarios
      </button>

      <div className="card card-glow" style={{ marginTop: '0.8rem' }}>
        <div className="card-header">
          <div className="card-title">
            {selectedScenario.icon} {selectedScenario.name}
          </div>
          <span className="tag tag-blue">Live Call</span>
        </div>

        <div className="voice-conversation" style={{ maxHeight: 360 }}>
          {history.map((h, i) => (
            <div key={i} className={`conv-msg ${h.role === 'user' ? 'user' : 'ai'}`}>
              <div className="cmeta">{h.role === 'user' ? 'You (Agent)' : 'Customer'}</div>
              <div className="cbody">{h.content}</div>
            </div>
          ))}
        </div>

        {loading && (
          <div className="loading-state">
            <div className="spin"></div>
            <p>Customer responding...</p>
          </div>
        )}

        {!qaReport && (
          <div style={{ marginTop: '0.8rem' }}>
            <textarea
              className="textarea"
              rows={3}
              placeholder="Type what you'd say to the customer..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
            />
            <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.6rem', flexWrap: 'wrap' }}>
              <button className="btn btn-primary" disabled={loading} onClick={sendAgentReply}>
                📤 Send
              </button>
              <button className="btn btn-outline" disabled={loading || history.length < 2} onClick={endCallAndAudit}>
                ☎️ End Call &amp; Get QA Feedback
              </button>
            </div>
          </div>
        )}
      </div>

      {qaReport && (
        <div className="card card-glow">
          <div className="card-header">
            <div className="card-title">📋 QA Audit Report</div>
          </div>
          <div className="band-meter">
            <div className="band-big" style={{ color: 'var(--green)' }}>
              {qaReport.score}
            </div>
            <div className="band-info">
              <div className="band-bar-label">Overall Call Quality Score / 100</div>
            </div>
          </div>

          <div style={{ marginTop: '1rem' }}>
            <div className="skill-contrib-row">
              <span>🤝 Professionalism: {qaReport.professionalism}</span>
            </div>
            <div className="skill-contrib-row">
              <span>❤️ Empathy: {qaReport.empathy}</span>
            </div>
            <div className="skill-contrib-row">
              <span>🛠️ Resolution: {qaReport.resolution}</span>
            </div>
            <div className="skill-contrib-row">
              <span>🗣️ English Clarity: {qaReport.english}</span>
            </div>
          </div>

          <div className="ai-box" style={{ marginTop: '0.8rem' }}>
            <strong style={{ color: 'var(--blue2)' }}>💡 Actionable Advice:</strong> {qaReport.tips}
          </div>

          <button className="btn btn-primary" style={{ marginTop: '1rem' }} onClick={() => startScenario(selectedScenario)}>
            ↺ Try Scenario Again
          </button>
        </div>
      )}
    </div>
  );
};
