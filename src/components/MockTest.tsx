import React, { useState } from 'react';
import { PageId } from '../types';
import { askAIJSON } from '../lib/ai';

interface MockTestProps {
  apiKey: string;
  onNavigate: (page: PageId) => void;
  onRecordResult: (type: string, band: number | null, notes: string, score100?: number) => void;
}

const ADVANCED_WORDS = [
  'ubiquitous',
  'ephemeral',
  'perspicacious',
  'obfuscate',
  'ameliorate',
  'surreptitious',
  'magnanimous',
  'equivocate',
  'loquacious',
  'assiduous',
  'recalcitrant',
  'zeitgeist',
  'catharsis',
  'propitious',
  'vicarious',
];

export const MockTest: React.FC<MockTestProps> = ({ apiKey, onNavigate, onRecordResult }) => {
  const [sprintActive, setSprintActive] = useState(false);
  const [sprintQ, setSprintQ] = useState(0);
  const [sprintScore, setSprintScore] = useState(0);
  const [currentQuestion, setCurrentQuestion] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const startVocabSprint = async () => {
    setSprintActive(true);
    setSprintQ(0);
    setSprintScore(0);
    loadSprintQuestion(0, 0);
  };

  const loadSprintQuestion = async (qNum: number, currentScore: number) => {
    if (qNum >= 10) {
      setSprintActive(false);
      const finalScore = Math.round((currentScore / 10) * 100);
      onRecordResult('Vocab Sprint Mock', null, `Score ${currentScore}/10`, finalScore);
      alert(`Sprint Complete! You scored ${currentScore}/10 (${finalScore}%).`);
      return;
    }

    setLoading(true);
    const word = ADVANCED_WORDS[Math.floor(Math.random() * ADVANCED_WORDS.length)];

    try {
      const data = await askAIJSON<{
        question: string;
        correct: string;
        wrong1: string;
        wrong2: string;
        wrong3: string;
      }>(
        [
          {
            role: 'user',
            content: `MCQ for "${word}". JSON: {"question":"What does '${word}' mean?","correct":"correct def","wrong1":"wrong def","wrong2":"wrong def","wrong3":"wrong def"}`,
          },
        ],
        apiKey
      );

      const options = [
        { text: data.correct, correct: true },
        { text: data.wrong1, correct: false },
        { text: data.wrong2, correct: false },
        { text: data.wrong3, correct: false },
      ].sort(() => Math.random() - 0.5);

      setCurrentQuestion({
        word,
        question: data.question,
        options,
      });
      setSprintQ(qNum);
    } catch {
      // Fallback question
      setCurrentQuestion({
        word: 'ubiquitous',
        question: "What does 'ubiquitous' mean?",
        options: [
          { text: 'Present everywhere', correct: true },
          { text: 'Rare and hard to find', correct: false },
          { text: 'Extremely fast', correct: false },
          { text: 'Heavy and dense', correct: false },
        ],
      });
      setSprintQ(qNum);
    } finally {
      setLoading(false);
    }
  };

  const answerSprint = (isCorrect: boolean) => {
    const newScore = isCorrect ? sprintScore + 1 : sprintScore;
    setSprintScore(newScore);
    loadSprintQuestion(sprintQ + 1, newScore);
  };

  return (
    <div className="page active">
      <div className="page-header">
        <div className="page-title">🎯 Mock Test Center</div>
        <div className="page-subtitle">Full timed IELTS simulation with AI scoring. Choose a module to begin.</div>
      </div>

      {!sprintActive ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
          <div className="card" style={{ cursor: 'pointer', textAlign: 'center' }} onClick={() => onNavigate('writing')}>
            <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>✍️</div>
            <div className="card-title" style={{ justifyContent: 'center' }}>
              Writing Mock
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginTop: '0.4rem' }}>
              Task 1 + Task 2 · 60 minutes
            </p>
            <button className="btn btn-primary btn-sm" style={{ marginTop: '0.8rem' }}>
              Start Writing Mock
            </button>
          </div>

          <div className="card" style={{ cursor: 'pointer', textAlign: 'center' }} onClick={() => onNavigate('speaking')}>
            <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>🗣️</div>
            <div className="card-title" style={{ justifyContent: 'center' }}>
              Speaking Mock
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginTop: '0.4rem' }}>
              Parts 1, 2 &amp; 3 · 15 minutes
            </p>
            <button className="btn btn-primary btn-sm" style={{ marginTop: '0.8rem' }}>
              Start Speaking Mock
            </button>
          </div>

          <div className="card" style={{ cursor: 'pointer', textAlign: 'center' }} onClick={() => onNavigate('reading')}>
            <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>📖</div>
            <div className="card-title" style={{ justifyContent: 'center' }}>
              Reading Mock
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginTop: '0.4rem' }}>
              Full passage &amp; questions · 60 minutes
            </p>
            <button className="btn btn-primary btn-sm" style={{ marginTop: '0.8rem' }}>
              Start Reading Mock
            </button>
          </div>

          <div className="card" style={{ cursor: 'pointer', textAlign: 'center' }} onClick={startVocabSprint}>
            <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>📚</div>
            <div className="card-title" style={{ justifyContent: 'center' }}>
              Vocab Sprint
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginTop: '0.4rem' }}>
              10 fast questions · 5 minutes
            </p>
            <button className="btn btn-primary btn-sm" style={{ marginTop: '0.8rem' }}>
              Start Vocab Sprint
            </button>
          </div>
        </div>
      ) : (
        <div className="card card-glow">
          <div className="card-header">
            <div className="card-title">📚 Vocab Sprint ({sprintQ + 1}/10)</div>
            <span className="tag tag-blue">Score: {sprintScore}</span>
          </div>

          {loading ? (
            <div className="loading-state">
              <div className="spin spin-lg"></div>
              <p>Loading question...</p>
            </div>
          ) : currentQuestion ? (
            <div>
              <div style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '1rem' }}>
                {currentQuestion.question}
              </div>
              {currentQuestion.options.map((opt: any, i: number) => {
                const letter = ['A', 'B', 'C', 'D'][i];
                return (
                  <div key={i} className="mcq-opt" onClick={() => answerSprint(opt.correct)}>
                    <span className="mcq-letter">{letter}</span>
                    {opt.text}
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
};
