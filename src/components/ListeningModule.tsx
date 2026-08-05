import React, { useState } from 'react';
import { askAIJSON } from '../lib/ai';

interface ListeningModuleProps {
  apiKey: string;
  onRecordResult: (type: string, band: number, notes: string) => void;
}

export const ListeningModule: React.FC<ListeningModuleProps> = ({ apiKey, onRecordResult }) => {
  const [type, setType] = useState('conversation');
  const [loading, setLoading] = useState(false);
  const [scenario, setScenario] = useState<{
    title: string;
    transcript: string;
    questions: Array<{ q: string; options: string[]; answer: string; selected?: string }>;
  } | null>(null);

  const [submitted, setSubmitted] = useState(false);

  const generateScenario = async () => {
    setLoading(true);
    setSubmitted(false);
    try {
      const data = await askAIJSON<{
        title: string;
        transcript: string;
        questions: Array<{ q: string; options: string[]; answer: string }>;
      }>(
        [
          {
            role: 'user',
            content: `Generate an IELTS Listening ${type} scenario. Return JSON: {"title":"...","transcript":"200 word transcript...","questions":[{"q":"...","options":["A. ...","B. ...","C. ...","D. ..."],"answer":"A"}]}`,
          },
        ],
        apiKey
      );

      setScenario({
        title: data.title || 'Listening Scenario',
        transcript: data.transcript || '',
        questions: (data.questions || []).map((q) => ({ ...q })),
      });
    } catch (e: any) {
      alert(`Error generating scenario: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  const playAudio = () => {
    if (!scenario || typeof window === 'undefined' || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(scenario.transcript);
    utt.rate = 0.95;
    window.speechSynthesis.speak(utt);
  };

  const submitAnswers = () => {
    if (!scenario) return;
    setSubmitted(true);
    let correct = 0;
    scenario.questions.forEach((q) => {
      if (q.selected === q.answer) correct++;
    });
    const pct = correct / (scenario.questions.length || 1);
    const estimatedBand = parseFloat((5.0 + pct * 4.0).toFixed(1));
    onRecordResult('Listening Practice', estimatedBand, `${correct}/${scenario.questions.length} correct`);
  };

  return (
    <div className="page active">
      <div className="page-header">
        <div className="page-title">👂 Listening Practice</div>
        <div className="page-subtitle">
          AI generates scenario transcripts + questions. Listen to the audio clip and answer.
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">🎧 Scenario</div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <select
              className="sel-input"
              value={type}
              onChange={(e) => setType(e.target.value)}
            >
              <option value="conversation">Two-person Conversation</option>
              <option value="monologue">Academic Monologue</option>
              <option value="announcement">Public Announcement</option>
            </select>
            <button className="btn btn-outline btn-sm" disabled={loading} onClick={generateScenario}>
              🎲 New Scenario
            </button>
          </div>
        </div>

        {loading ? (
          <div className="loading-state">
            <div className="spin spin-lg"></div>
            <p>Generating scenario &amp; audio...</p>
          </div>
        ) : scenario ? (
          <div>
            <div style={{ textAlign: 'center', margin: '1rem 0' }}>
              <button className="btn btn-primary" onClick={playAudio}>
                ▶ Play Listening Audio
              </button>
            </div>
            <div className="passage">
              <strong>Transcript:</strong>
              <br />
              <br />
              {scenario.transcript}
            </div>
          </div>
        ) : (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '2rem', fontSize: '0.88rem' }}>
            Click "New Scenario" to generate a listening test scenario.
          </p>
        )}
      </div>

      {scenario && !loading && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">❓ Questions</div>
          </div>

          {scenario.questions.map((q, qi) => (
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
                        const updated = [...scenario.questions];
                        updated[qi].selected = letter;
                        setScenario({ ...scenario, questions: updated });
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
              <div className="band-big" style={{ color: 'var(--cyan)' }}>
                {(
                  5.0 +
                  (scenario.questions.filter((q) => q.selected === q.answer).length /
                    scenario.questions.length) *
                    4.0
                ).toFixed(1)}
              </div>
              <div className="band-info">
                <div className="band-bar-label">
                  Score:{' '}
                  {scenario.questions.filter((q) => q.selected === q.answer).length} /{' '}
                  {scenario.questions.length} Correct
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
