import React, { useState } from 'react';
import { askAI, askAIJSON } from '../lib/ai';

interface AIDictionaryProps {
  apiKey: string;
  onAddXp: (amount: number) => void;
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
  'perfidious',
  'loquacious',
  'assiduous',
  'recalcitrant',
  'verisimilitude',
  'zeitgeist',
  'catharsis',
  'propitious',
  'vicarious',
  'laconic',
  'hubris',
  'proclivity',
];

export const AIDictionary: React.FC<AIDictionaryProps> = ({ apiKey, onAddXp }) => {
  const [word, setWord] = useState('');
  const [loading, setLoading] = useState(false);
  const [entry, setEntry] = useState<string | null>(null);

  // Quiz state
  const [quizLoading, setQuizLoading] = useState(false);
  const [quiz, setQuiz] = useState<{
    word: string;
    question: string;
    options: Array<{ text: string; correct: boolean }>;
    example: string;
    answered?: number;
  } | null>(null);

  const lookup = async (targetWord?: string) => {
    const w = targetWord || word;
    if (!w.trim()) return;
    setWord(w);
    setLoading(true);

    try {
      const res = await askAI(
        [
          {
            role: 'user',
            content: `Provide a complete IELTS dictionary entry for "${w}":\n- Definition\n- Part of Speech & Pronunciation\n- 5 Synonyms & 2 Antonyms\n- 5 Natural Collocations\n- Band 8 IELTS Writing & Speaking example sentences\n- Word Family forms\n- Common learner mistake`,
          },
        ],
        apiKey
      );
      setEntry(res);
    } catch (e: any) {
      setEntry(`Error: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  const randomWord = () => {
    const w = ADVANCED_WORDS[Math.floor(Math.random() * ADVANCED_WORDS.length)];
    lookup(w);
  };

  const generateQuiz = async () => {
    setQuizLoading(true);
    const targetWord = ADVANCED_WORDS[Math.floor(Math.random() * ADVANCED_WORDS.length)];

    try {
      const data = await askAIJSON<{
        word: string;
        question: string;
        correct: string;
        wrong1: string;
        wrong2: string;
        wrong3: string;
        example: string;
      }>(
        [
          {
            role: 'user',
            content: `Create an IELTS vocabulary MCQ for word "${targetWord}". Return JSON: {"word":"${targetWord}","question":"What does '${targetWord}' mean?","correct":"correct definition","wrong1":"wrong def","wrong2":"wrong def","wrong3":"wrong def","example":"Example sentence"}`,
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

      setQuiz({
        word: data.word,
        question: data.question,
        options,
        example: data.example,
      });
    } catch (e: any) {
      alert(`Error generating quiz: ${e.message}`);
    } finally {
      setQuizLoading(false);
    }
  };

  const handleQuizAnswer = (idx: number, isCorrect: boolean) => {
    if (!quiz || quiz.answered != null) return;
    setQuiz({ ...quiz, answered: idx });
    if (isCorrect) onAddXp(15);
    else onAddXp(3);
  };

  return (
    <div className="page active">
      <div className="page-header">
        <div className="page-title">📖 AI Dictionary</div>
        <div className="page-subtitle">
          Advanced English word lookup with IELTS usage, synonyms, collocations &amp; example sentences.
        </div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
          <input
            className="input-field"
            type="text"
            placeholder="Enter a word to look up..."
            style={{ flex: 1 }}
            value={word}
            onChange={(e) => setWord(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && lookup()}
          />
          <button className="btn btn-primary" disabled={loading} onClick={() => lookup()}>
            🔍 Look Up
          </button>
          <button className="btn btn-outline" disabled={loading} onClick={randomWord}>
            🎲 Random Word
          </button>
        </div>

        {loading && (
          <div className="loading-state">
            <div className="spin spin-lg"></div>
            <p>Fetching dictionary entry...</p>
          </div>
        )}

        {entry && !loading && (
          <div className="ai-box" style={{ whitespace: 'pre-wrap' }}>
            {entry}
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">📚 MCQ Vocabulary Quiz</div>
          <button className="btn btn-primary btn-sm" disabled={quizLoading} onClick={generateQuiz}>
            🎯 Generate Question
          </button>
        </div>

        {quizLoading ? (
          <div className="loading-state">
            <div className="spin"></div>
            <p>Generating MCQ question...</p>
          </div>
        ) : quiz ? (
          <div>
            <div style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.8rem' }}>
              What does <em style={{ color: 'var(--blue2)' }}>{quiz.word}</em> mean?
            </div>
            {quiz.options.map((opt, i) => {
              const letter = ['A', 'B', 'C', 'D'][i];
              let optClass = 'mcq-opt';
              if (quiz.answered != null) {
                optClass += ' done';
                if (opt.correct) optClass += ' correct';
                else if (quiz.answered === i) optClass += ' wrong';
              }

              return (
                <div key={i} className={optClass} onClick={() => handleQuizAnswer(i, opt.correct)}>
                  <span className="mcq-letter">{letter}</span>
                  {opt.text}
                </div>
              );
            })}

            {quiz.answered != null && (
              <div className="ai-box" style={{ marginTop: '0.8rem' }}>
                <strong>
                  {quiz.options[quiz.answered].correct ? '✅ Correct! (+15 XP)' : '❌ Incorrect (+3 XP)'}
                </strong>
                <br />
                <br />
                <em>"{quiz.example}"</em>
              </div>
            )}
          </div>
        ) : (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            Click "Generate Question" to test your knowledge of advanced vocabulary!
          </p>
        )}
      </div>
    </div>
  );
};
