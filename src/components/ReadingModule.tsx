import React, { useState } from 'react';
import { askAIJSON } from '../lib/ai';

interface ReadingModuleProps {
  apiKey: string;
  onRecordResult: (type: string, band: number, notes: string) => void;
}

export const ReadingModule: React.FC<ReadingModuleProps> = ({ apiKey, onRecordResult }) => {
  const [type, setType] = useState<'academic' | 'general'>('academic');
  const [loading, setLoading] = useState(false);
  const [passageData, setPassageData] = useState<{
    title: string;
    passage: string;
    questions: Array<{ q: string; options: string[]; answer: string; selected?: string }>;
  } | null>(null);

  const [submitted, setSubmitted] = useState(false);

  const generateReading = async () => {
    setLoading(true);
    setSubmitted(false);
    try {
      const data = await askAIJSON<{
        title: string;
        passage: string;
        questions: Array<{ q: string; options: string[]; answer: string }>;
      }>(
        [
          {
            role: 'user',
            content: `Generate an IELTS ${type} reading passage with 5 comprehension questions. Return JSON: {"title":"...","passage":"3 paragraph passage (250 words)...","questions":[{"q":"...","options":["A. ...","B. ...","C. ...","D. ..."],"answer":"A"}]}`,
          },
        ],
        apiKey
      );

      setPassageData({
        title: data.title || 'Reading Passage',
        passage: data.passage || '',
        questions: (data.questions || []).map((q) => ({ ...q })),
      });
    } catch (e: any) {
      alert(`Error generating passage: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  const submitAnswers = () => {
    if (!passageData) return;
    setSubmitted(true);
    let correct = 0;
    passageData.questions.forEach((q) => {
      if (q.selected === q.answer) correct++;
    });
    const pct = correct / (passageData.questions.length || 1);
    const estimatedBand = parseFloat((5.0 + pct * 4.0).toFixed(1));
    onRecordResult('Reading Practice', estimatedBand, `${correct}/${passageData.questions.length} correct`);
  };

  return (
    <div className="page active">
      <div className="page-header">
        <div className="page-title">📖 Reading Practice</div>
        <div className="page-subtitle">
          AI generates full IELTS-style passages with questions. Read carefully and answer.
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">📄 Passage Generator</div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <select
              className="sel-input"
              value={type}
              onChange={(e) => setType(e.target.value as any)}
            >
              <option value="academic">Academic</option>
              <option value="general">General Training</option>
            </select>
            <button className="btn btn-outline btn-sm" disabled={loading} onClick={generateReading}>
              🎲 New Passage
            </button>
          </div>
        </div>

        {loading ? (
          <div className="loading-state">
            <div className="spin spin-lg"></div>
            <p>Generating reading passage &amp; questions...</p>
          </div>
        ) : passageData ? (
          <div>
            <div className="passage">
              <strong>{passageData.title}</strong>
              <br />
              <br />
              {passageData.passage}
            </div>
          </div>
        ) : (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '2rem', fontSize: '0.88rem' }}>
            Click "New Passage" to generate an IELTS reading passage.
          </p>
        )}
      </div>

      {passageData && !loading && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">❓ Questions ({passageData.questions.length})</div>
          </div>

          {passageData.questions.map((q, qi) => (
            <div key={qi} style={{ marginBottom: '1.2rem' }}>
              <p style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '0.5rem' }}>
                {qi + 1}. {q.q}
              </p>
              <div>
                {q.options.map((opt, oi) => {
                  const letter = ['A', 'B', 'C', 'D'][oi];
                  const isSelected = q.selected === letter;
                  let optClass = 'mcq-opt';
                  if (submitted) {
                    optClass += ' done';
                    if (letter === q.answer) optClass += ' correct';
                    else if (isSelected) optClass += ' wrong';
                  } else if (isSelected) {
                    optClass += ' selected';
                  }

                  return (
                    <div
                      key={oi}
                      className={optClass}
                      onClick={() => {
                        if (submitted) return;
                        const updated = [...passageData.questions];
                        updated[qi].selected = letter;
                        setPassageData({ ...passageData, questions: updated });
                      }}
                    >
                      <span className="mcq-letter">{letter}</span>
                      {opt.slice(3)}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {!submitted ? (
            <button className="btn btn-primary" onClick={submitAnswers}>
              Submit Answers
            </button>
          ) : (
            <div className="band-meter" style={{ marginTop: '1rem' }}>
              <div className="band-big" style={{ color: 'var(--blue2)' }}>
                {(
                  5.0 +
                  (passageData.questions.filter((q) => q.selected === q.answer).length /
                    passageData.questions.length) *
                    4.0
                ).toFixed(1)}
              </div>
              <div className="band-info">
                <div className="band-bar-label">
                  Score:{' '}
                  {passageData.questions.filter((q) => q.selected === q.answer).length} /{' '}
                  {passageData.questions.length} Correct
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
