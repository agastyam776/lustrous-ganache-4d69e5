import React, { useState } from 'react';
import { askAI } from '../lib/ai';

interface TipsAndStrategiesProps {
  apiKey: string;
  targetBand: string;
}

const CATEGORIES = [
  { id: 'writing', name: '✍️ Writing Tips' },
  { id: 'speaking', name: '🗣️ Speaking Tips' },
  { id: 'reading', name: '📖 Reading Tips' },
  { id: 'listening', name: '👂 Listening Tips' },
  { id: 'vocabulary', name: '📚 Vocab Tips' },
  { id: 'grammar', name: '🔍 Grammar Tips' },
  { id: 'time', name: '⏱️ Time Management' },
  { id: 'band8', name: '🎯 Band 8 Secrets' },
];

export const TipsAndStrategies: React.FC<TipsAndStrategiesProps> = ({ apiKey, targetBand }) => {
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [tips, setTips] = useState<string | null>(null);

  const loadTips = async (cat: string) => {
    setActiveCategory(cat);
    setLoading(true);
    try {
      const res = await askAI(
        [
          {
            role: 'user',
            content: `Provide 5 actionable, expert IELTS strategy tips for category "${cat}". Target: Band ${targetBand}. Format clearly with numbered bullet points.`,
          },
        ],
        apiKey
      );
      setTips(res);
    } catch (e: any) {
      setTips(`Error: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page active">
      <div className="page-header">
        <div className="page-title">💡 IELTS Tips &amp; Strategies</div>
        <div className="page-subtitle">AI-generated expert tips for every skill. Select a category below!</div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.8rem', marginBottom: '1rem' }}>
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            className={`btn ${activeCategory === cat.id ? 'btn-primary' : 'btn-outline'}`}
            disabled={loading}
            onClick={() => loadTips(cat.id)}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {loading && (
        <div className="card">
          <div className="loading-state">
            <div className="spin spin-lg"></div>
            <p>Generating tips...</p>
          </div>
        </div>
      )}

      {tips && !loading && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">💡 {activeCategory?.toUpperCase()} Strategies</div>
          </div>
          <div className="ai-box" style={{ whitespace: 'pre-wrap' }}>
            {tips}
          </div>
        </div>
      )}
    </div>
  );
};
