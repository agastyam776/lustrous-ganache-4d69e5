import React, { useState } from 'react';
import { askAI } from '../lib/ai';

interface GrammarCorrectorProps {
  apiKey: string;
  targetBand: string;
  onRecordResult: (type: string, band: number | null, notes: string, score100?: number) => void;
}

export const GrammarCorrector: React.FC<GrammarCorrectorProps> = ({ apiKey, targetBand, onRecordResult }) => {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [resultTitle, setResultTitle] = useState('');
  const [result, setResult] = useState<string | null>(null);

  const checkGrammar = async () => {
    if (!text.trim()) return;
    setLoading(true);
    setResultTitle('🔍 Grammar & Structure Analysis');
    try {
      const res = await askAI(
        [
          {
            role: 'user',
            content: `Analyse this text for IELTS grammar accuracy:\n\n"${text}"\n\nProvide:\n1. Estimated IELTS Band for Grammatical Range & Accuracy (X/9)\n2. List ALL grammar/punctuation errors found with: [Error] -> [Correction] - Explanation\n3. Corrected text\n4. 3 specific tips to reach Band ${targetBand}`,
          },
        ],
        apiKey
      );
      setResult(res);

      const bandMatch = res.match(/(\d+\.?\d*)\/9/i);
      if (bandMatch) {
        onRecordResult('Grammar Correction', parseFloat(bandMatch[1]), 'Grammar check');
      }
    } catch (e: any) {
      setResult(`Error: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  const bandifyText = async () => {
    if (!text.trim()) return;
    setLoading(true);
    setResultTitle(`📊 Band ${targetBand} Transformation`);
    try {
      const res = await askAI(
        [
          {
            role: 'user',
            content: `Rewrite this text to achieve Band ${targetBand} level grammar and vocabulary for IELTS. Show: 1) Rewritten text, 2) Key vocabulary/structure changes made:\n\n"${text}"`,
          },
        ],
        apiKey
      );
      setResult(res);
    } catch (e: any) {
      setResult(`Error: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  const formalizeText = async () => {
    if (!text.trim()) return;
    setLoading(true);
    setResultTitle('🎩 Formal & Academic Version');
    try {
      const res = await askAI(
        [
          {
            role: 'user',
            content: `Convert this text into formal academic English for IELTS Writing Task 2. Avoid informal phrasing or contractions. Show formal text + replacements made:\n\n"${text}"`,
          },
        ],
        apiKey
      );
      setResult(res);
    } catch (e: any) {
      setResult(`Error: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  const simplifyText = async () => {
    if (!text.trim()) return;
    setLoading(true);
    setResultTitle('✂️ Simplified & Clear Version');
    try {
      const res = await askAI(
        [
          {
            role: 'user',
            content: `Simplify this text for maximum clarity while retaining precise meaning:\n\n"${text}"`,
          },
        ],
        apiKey
      );
      setResult(res);
    } catch (e: any) {
      setResult(`Error: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page active">
      <div className="page-header">
        <div className="page-title">🔍 Grammar Corrector</div>
        <div className="page-subtitle">
          Paste any text. AI highlights errors, explains them, and rewrites at Band 8+ level.
        </div>
      </div>

      <div className="card">
        <textarea
          className="textarea"
          rows={8}
          placeholder="Paste your paragraph or essay here for analysis..."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.7rem', flexWrap: 'wrap' }}>
          <button className="btn btn-primary" disabled={loading} onClick={checkGrammar}>
            🔍 Check Grammar
          </button>
          <button className="btn btn-outline" disabled={loading} onClick={bandifyText}>
            📊 Band-ify
          </button>
          <button className="btn btn-outline" disabled={loading} onClick={formalizeText}>
            🎩 Formalize
          </button>
          <button className="btn btn-outline" disabled={loading} onClick={simplifyText}>
            ✂️ Simplify
          </button>
        </div>
      </div>

      {loading && (
        <div className="card">
          <div className="loading-state">
            <div className="spin spin-lg"></div>
            <p>Analyzing text with AI...</p>
          </div>
        </div>
      )}

      {result && !loading && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">{resultTitle}</div>
          </div>
          <div className="ai-box" style={{ whitespace: 'pre-wrap' }}>
            {result}
          </div>
        </div>
      )}
    </div>
  );
};
