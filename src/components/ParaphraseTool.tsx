import React, { useState } from 'react';
import { askAI, askAIJSON } from '../lib/ai';

interface ParaphraseToolProps {
  apiKey: string;
  targetBand: string;
}

export const ParaphraseTool: React.FC<ParaphraseToolProps> = ({ apiKey, targetBand }) => {
  const [text, setText] = useState('');
  const [style, setStyle] = useState('academic');
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState<string | null>(null);
  const [versions, setVersions] = useState<{ v1?: string; v2?: string; v3?: string } | null>(null);

  const doParaphrase = async () => {
    if (!text.trim()) return;
    setLoading(true);
    setVersions(null);
    try {
      const res = await askAI(
        [
          {
            role: 'user',
            content: `Paraphrase this text in ${style} style for IELTS Band ${targetBand}. Output only the paraphrased version:\n\n"${text}"`,
          },
        ],
        apiKey
      );
      setOutput(res);
    } catch (e: any) {
      setOutput(`Error: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  const generate3Ways = async () => {
    if (!text.trim()) return;
    setLoading(true);
    setOutput(null);
    try {
      const data = await askAIJSON<{ v1: string; v2: string; v3: string }>(
        [
          {
            role: 'user',
            content: `Paraphrase this text 3 different ways for IELTS Band ${targetBand}. Return JSON: {"v1":"formal academic version","v2":"concise version","v3":"complex sophisticated version"}. Text: "${text}"`,
          },
        ],
        apiKey
      );
      setVersions(data);
    } catch (e: any) {
      alert(`Error generating versions: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page active">
      <div className="page-header">
        <div className="page-title">🔄 Paraphrase Tool</div>
        <div className="page-subtitle">
          Rewrite sentences at Band 7-8 level with richer vocabulary and varied sentence structure.
        </div>
      </div>

      <div className="card">
        <textarea
          className="textarea"
          rows={5}
          placeholder="Enter text to paraphrase..."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />

        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.7rem', flexWrap: 'wrap' }}>
          <select className="sel-input" value={style} onChange={(e) => setStyle(e.target.value)}>
            <option value="academic">Academic</option>
            <option value="formal">Formal</option>
            <option value="concise">More Concise</option>
            <option value="band8">Band 8 Target</option>
            <option value="complex">More Complex</option>
          </select>

          <button className="btn btn-primary" disabled={loading} onClick={doParaphrase}>
            🔄 Paraphrase
          </button>

          <button className="btn btn-outline" disabled={loading} onClick={generate3Ways}>
            ✨ 3 Versions
          </button>
        </div>
      </div>

      {loading && (
        <div className="card">
          <div className="loading-state">
            <div className="spin spin-lg"></div>
            <p>Paraphrasing text...</p>
          </div>
        </div>
      )}

      {output && !loading && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">🔄 Paraphrased Result ({style})</div>
          </div>
          <div className="ai-box">{output}</div>
        </div>
      )}

      {versions && !loading && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">✨ 3 Paraphrase Versions</div>
          </div>
          <div style={{ marginBottom: '0.6rem' }}>
            <span className="tag tag-blue">Version 1 — Formal Academic</span>
            <div className="ai-box" style={{ marginTop: '0.4rem' }}>
              {versions.v1}
            </div>
          </div>
          <div style={{ marginBottom: '0.6rem' }}>
            <span className="tag tag-green">Version 2 — Concise</span>
            <div className="ai-box" style={{ marginTop: '0.4rem' }}>
              {versions.v2}
            </div>
          </div>
          <div>
            <span className="tag tag-purple">Version 3 — Complex &amp; Advanced</span>
            <div className="ai-box" style={{ marginTop: '0.4rem' }}>
              {versions.v3}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
