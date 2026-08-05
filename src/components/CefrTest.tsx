import React, { useState } from 'react';
import { askAI, askAIJSON } from '../lib/ai';
import { cefrFromScore } from '../lib/storage';

interface CefrTestProps {
  apiKey: string;
  onRecordResult: (type: string, band: number | null, notes: string, score100?: number) => void;
}

const SECTIONS = ['vocab', 'grammar', 'reading', 'listening', 'writing', 'speaking'] as const;
const SECTION_LABELS = {
  vocab: 'Vocabulary',
  grammar: 'Grammar',
  reading: 'Reading',
  listening: 'Listening',
  writing: 'Writing',
  speaking: 'Speaking',
};

export const CefrTest: React.FC<CefrTestProps> = ({ apiKey, onRecordResult }) => {
  const [started, setStarted] = useState(false);
  const [secIdx, setSecIdx] = useState(0);
  const [loading, setLoading] = useState(false);

  const [scores, setScores] = useState<Record<string, number | null>>({});
  const [details, setDetails] = useState<Record<string, string>>({});

  // Question banks
  const [questions, setQuestions] = useState<
    Array<{ q: string; options: string[]; answer: string; level?: string; selected?: string }>
  >([]);

  const [readingData, setReadingPassage] = useState<{ title: string; passage: string } | null>(null);
  const [listeningText, setListeningText] = useState<string>('');
  const [writingPrompt, setWritingPrompt] = useState<string>('');
  const [speakingPrompt, setSpeakingPrompt] = useState<string>('');
  const [userInput, setUserInput] = useState<string>('');
  const [evalReport, setEvalReport] = useState<string | null>(null);

  const startTest = () => {
    setStarted(true);
    setSecIdx(0);
    setScores({});
    setDetails({});
    loadVocabSection();
  };

  // --- Section 1: Vocab ---
  const loadVocabSection = async () => {
    setLoading(true);
    try {
      const data = await askAIJSON<{
        questions: Array<{ q: string; options: string[]; answer: string; level: string }>;
      }>(
        [
          {
            role: 'user',
            content:
              'Generate 10 English vocabulary MCQs ordered from CEFR A1 to C2 difficulty. Return JSON: {"questions":[{"q":"...","options":["A. ...","B. ...","C. ...","D. ..."],"answer":"A","level":"A1"}]}',
          },
        ],
        apiKey
      );
      setQuestions((data.questions || []).map((q) => ({ ...q })));
    } catch {
      setQuestions([
        {
          q: 'What is a synonym for "happy"?',
          options: ['A. Sad', 'B. Joyful', 'C. Angry', 'D. Tired'],
          answer: 'B',
          level: 'A1',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleMcqSubmit = () => {
    let correct = 0;
    questions.forEach((q) => {
      if (q.selected === q.answer) correct++;
    });
    const pct = Math.round((correct / (questions.length || 1)) * 100);
    const secName = SECTIONS[secIdx];
    setScores((prev) => ({ ...prev, [secName]: pct }));
    setDetails((prev) => ({ ...prev, [secName]: `${correct}/${questions.length} correct` }));

    // Advance
    if (secIdx === 0) {
      setSecIdx(1);
      loadGrammarSection();
    } else if (secIdx === 1) {
      setSecIdx(2);
      loadReadingSection();
    } else if (secIdx === 3) {
      setSecIdx(4);
      loadWritingSection();
    }
  };

  // --- Section 2: Grammar ---
  const loadGrammarSection = async () => {
    setLoading(true);
    try {
      const data = await askAIJSON<{
        questions: Array<{ q: string; options: string[]; answer: string; level: string }>;
      }>(
        [
          {
            role: 'user',
            content:
              'Generate 10 English grammar MCQs ordered from CEFR A1 to C2 difficulty covering tenses and sentence structure. Return JSON: {"questions":[{"q":"...","options":["A. ...","B. ...","C. ...","D. ..."],"answer":"A","level":"A1"}]}',
          },
        ],
        apiKey
      );
      setQuestions((data.questions || []).map((q) => ({ ...q })));
    } catch {
      setQuestions([
        {
          q: 'She ___ to the store yesterday.',
          options: ['A. go', 'B. went', 'C. gone', 'D. going'],
          answer: 'B',
          level: 'A1',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // --- Section 3: Reading ---
  const loadReadingSection = async () => {
    setLoading(true);
    try {
      const data = await askAIJSON<{
        title: string;
        passage: string;
        questions: Array<{ q: string; options: string[]; answer: string }>;
      }>(
        [
          {
            role: 'user',
            content:
              'Generate a B2/C1 reading passage (200 words) with 5 comprehension questions. Return JSON: {"title":"...","passage":"...","questions":[{"q":"...","options":["A. ...","B. ...","C. ...","D. ..."],"answer":"A"}]}',
          },
        ],
        apiKey
      );
      setReadingPassage({ title: data.title || 'Reading', passage: data.passage || '' });
      setQuestions((data.questions || []).map((q) => ({ ...q })));
    } catch {
      setReadingPassage({
        title: 'Global Renewable Energy',
        passage: 'Solar and wind energy have experienced unprecedented growth globally.',
      });
      setQuestions([
        {
          q: 'What has experienced growth?',
          options: ['A. Coal', 'B. Solar and wind energy', 'C. Nuclear', 'D. Oil'],
          answer: 'B',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleReadingDone = () => {
    let correct = 0;
    questions.forEach((q) => {
      if (q.selected === q.answer) correct++;
    });
    const pct = Math.round((correct / (questions.length || 1)) * 100);
    setScores((prev) => ({ ...prev, reading: pct }));
    setDetails((prev) => ({ ...prev, reading: `${correct}/${questions.length} correct` }));

    setSecIdx(3);
    loadListeningSection();
  };

  // --- Section 4: Listening ---
  const loadListeningSection = async () => {
    setLoading(true);
    try {
      const data = await askAIJSON<{
        text: string;
        questions: Array<{ q: string; options: string[]; answer: string }>;
      }>(
        [
          {
            role: 'user',
            content:
              'Generate a 150-word spoken transcript for a listening test + 4 questions. Return JSON: {"text":"...","questions":[{"q":"...","options":["A. ...","B. ...","C. ...","D. ..."],"answer":"A"}]}',
          },
        ],
        apiKey
      );
      setListeningText(data.text || '');
      setQuestions((data.questions || []).map((q) => ({ ...q })));
    } catch {
      setListeningText('Thank you for attending today\'s conference on international business communication.');
      setQuestions([
        {
          q: 'What is the conference about?',
          options: ['A. Technology', 'B. Business communication', 'C. Health', 'D. Sports'],
          answer: 'B',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const playListeningAudio = () => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(listeningText);
    utt.rate = 0.95;
    window.speechSynthesis.speak(utt);
  };

  // --- Section 5: Writing ---
  const loadWritingSection = () => {
    setWritingPrompt('Describe a major technological advancement in recent years and discuss its benefits and drawbacks.');
    setUserInput('');
  };

  const handleWritingSubmit = async () => {
    if (!userInput.trim()) return;
    setLoading(true);
    try {
      const data = await askAIJSON<{ score: number; cefr: string; feedback: string }>(
        [
          {
            role: 'user',
            content: `Evaluate this writing sample for CEFR level (0-100 score). Prompt: "${writingPrompt}". Response: "${userInput}". Return JSON: {"score":75,"cefr":"B2","feedback":"Clear structure with good vocabulary."}`,
          },
        ],
        apiKey
      );
      const score = data.score || 75;
      setScores((prev) => ({ ...prev, writing: score }));
      setDetails((prev) => ({ ...prev, writing: data.feedback || `CEFR Level ${data.cefr}` }));

      setSecIdx(5);
      loadSpeakingSection();
    } catch {
      setScores((prev) => ({ ...prev, writing: 75 }));
      setDetails((prev) => ({ ...prev, writing: 'Good writing response.' }));
      setSecIdx(5);
      loadSpeakingSection();
    } finally {
      setLoading(false);
    }
  };

  // --- Section 6: Speaking ---
  const loadSpeakingSection = () => {
    setSpeakingPrompt('Describe a skill you would like to master in the future and explain why it is important to you.');
    setUserInput('');
  };

  const handleSpeakingSubmit = async () => {
    if (!userInput.trim()) return;
    setLoading(true);
    try {
      const data = await askAIJSON<{ score: number; cefr: string; feedback: string }>(
        [
          {
            role: 'user',
            content: `Evaluate this spoken response for CEFR level (0-100 score). Prompt: "${speakingPrompt}". Response: "${userInput}". Return JSON: {"score":75,"cefr":"B2","feedback":"Fluently expressed with clear grammar."}`,
          },
        ],
        apiKey
      );
      const score = data.score || 75;
      const newScores = { ...scores, speaking: score };
      const newDetails = { ...details, speaking: data.feedback || `CEFR Level ${data.cefr}` };
      setScores(newScores);
      setDetails(newDetails);

      finishTest(newScores);
    } catch {
      const newScores = { ...scores, speaking: 75 };
      setScores(newScores);
      finishTest(newScores);
    } finally {
      setLoading(false);
    }
  };

  const finishTest = async (finalScores: Record<string, number | null>) => {
    const weights: Record<string, number> = {
      vocab: 0.18,
      grammar: 0.18,
      reading: 0.16,
      listening: 0.16,
      writing: 0.16,
      speaking: 0.16,
    };

    let total = 0;
    let wsum = 0;
    Object.keys(weights).forEach((k) => {
      if (finalScores[k] != null) {
        total += finalScores[k]! * weights[k];
        wsum += weights[k];
      }
    });

    const overall = wsum ? Math.round(total / wsum) : 75;
    const band = cefrFromScore(overall);

    setSecIdx(6);
    onRecordResult('CEFR Assessment', null, `Level ${band.label} (${overall}/100)`, overall);

    try {
      const report = await askAI(
        [
          {
            role: 'user',
            content: `Evaluate CEFR assessment results: Score ${overall}/100 (${band.label}). Provide 3 paragraphs: overall level verdict, skill strengths, and recommendations to reach the next level.`,
          },
        ],
        apiKey
      );
      setEvalReport(report);
    } catch {
      setEvalReport(`Your overall level is ${band.label} (${band.desc}). Continue practising vocabulary and complex sentence structures.`);
    }
  };

  if (!started) {
    return (
      <div className="page active">
        <div className="page-header">
          <div className="page-title">🌐 CEFR Full Language Assessment</div>
          <div className="page-subtitle">
            A comprehensive test across Vocabulary, Grammar, Reading, Listening, Writing, and Speaking mapped to A1–C2.
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">📋 Assessment Overview</div>
            <span className="tag tag-blue">~30-35 min</span>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: 1.9 }}>
            1️⃣ Vocabulary (A1→C2)<br />
            2️⃣ Grammar &amp; Tenses<br />
            3️⃣ Reading Comprehension<br />
            4️⃣ Listening (Audio playback)<br />
            5️⃣ Writing Evaluation<br />
            6️⃣ Speaking Evaluation
          </p>
          <button className="btn btn-primary" style={{ marginTop: '1rem' }} onClick={startTest}>
            ▶ Start Assessment
          </button>
        </div>
      </div>
    );
  }

  const overallScore = Math.round(
    ((scores.vocab || 70) +
      (scores.grammar || 70) +
      (scores.reading || 70) +
      (scores.listening || 70) +
      (scores.writing || 70) +
      (scores.speaking || 70)) /
      6
  );
  const overallBand = cefrFromScore(overallScore);

  return (
    <div className="page active">
      <div className="page-header">
        <div className="page-title">🌐 CEFR Assessment — {SECTION_LABELS[SECTIONS[secIdx] || 'vocab']}</div>
      </div>

      <div className="amcat-progress">
        {SECTIONS.map((s, i) => (
          <div key={s} className={`amcat-step ${i === secIdx ? 'active' : i < secIdx ? 'done' : ''}`}>
            {i + 1}. {SECTION_LABELS[s]}
          </div>
        ))}
      </div>

      {loading ? (
        <div className="card">
          <div className="loading-state">
            <div className="spin spin-lg"></div>
            <p>Loading section...</p>
          </div>
        </div>
      ) : (
        <>
          {(secIdx === 0 || secIdx === 1) && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">❓ {SECTION_LABELS[SECTIONS[secIdx]]} Questions</div>
              </div>
              {questions.map((q, qi) => (
                <div key={qi} style={{ marginBottom: '1rem' }}>
                  <p style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                    {qi + 1}. {q.q} {q.level && <span className="tag tag-purple">{q.level}</span>}
                  </p>
                  {q.options.map((opt, oi) => {
                    const letter = ['A', 'B', 'C', 'D'][oi];
                    return (
                      <div
                        key={oi}
                        className={`mcq-opt ${q.selected === letter ? 'selected' : ''}`}
                        onClick={() => {
                          const updated = [...questions];
                          updated[qi].selected = letter;
                          setQuestions(updated);
                        }}
                      >
                        <span className="mcq-letter">{letter}</span>
                        {opt.slice(3)}
                      </div>
                    );
                  })}
                </div>
              ))}
              <button className="btn btn-primary" onClick={handleMcqSubmit}>
                Submit Section Answers
              </button>
            </div>
          )}

          {secIdx === 2 && readingData && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">📖 {readingData.title}</div>
              </div>
              <div className="passage">{readingData.passage}</div>
              {questions.map((q, qi) => (
                <div key={qi} style={{ marginBottom: '1rem' }}>
                  <p style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                    {qi + 1}. {q.q}
                  </p>
                  {q.options.map((opt, oi) => {
                    const letter = ['A', 'B', 'C', 'D'][oi];
                    return (
                      <div
                        key={oi}
                        className={`mcq-opt ${q.selected === letter ? 'selected' : ''}`}
                        onClick={() => {
                          const updated = [...questions];
                          updated[qi].selected = letter;
                          setQuestions(updated);
                        }}
                      >
                        <span className="mcq-letter">{letter}</span>
                        {opt.slice(3)}
                      </div>
                    );
                  })}
                </div>
              ))}
              <button className="btn btn-primary" onClick={handleReadingDone}>
                Submit Reading Answers
              </button>
            </div>
          )}

          {secIdx === 3 && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">👂 Listening Comprehension</div>
              </div>
              <div style={{ textAlign: 'center', margin: '1rem 0' }}>
                <button className="btn btn-outline" onClick={playListeningAudio}>
                  ▶ Play Audio Passsage
                </button>
              </div>
              {questions.map((q, qi) => (
                <div key={qi} style={{ marginBottom: '1rem' }}>
                  <p style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                    {qi + 1}. {q.q}
                  </p>
                  {q.options.map((opt, oi) => {
                    const letter = ['A', 'B', 'C', 'D'][oi];
                    return (
                      <div
                        key={oi}
                        className={`mcq-opt ${q.selected === letter ? 'selected' : ''}`}
                        onClick={() => {
                          const updated = [...questions];
                          updated[qi].selected = letter;
                          setQuestions(updated);
                        }}
                      >
                        <span className="mcq-letter">{letter}</span>
                        {opt.slice(3)}
                      </div>
                    );
                  })}
                </div>
              ))}
              <button className="btn btn-primary" onClick={handleMcqSubmit}>
                Submit Listening Answers
              </button>
            </div>
          )}

          {secIdx === 4 && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">✍️ Writing Section</div>
              </div>
              <div className="passage">{writingPrompt}</div>
              <textarea
                className="textarea"
                rows={6}
                placeholder="Write your response here..."
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
              />
              <button className="btn btn-primary" style={{ marginTop: '0.8rem' }} onClick={handleWritingSubmit}>
                Submit Writing
              </button>
            </div>
          )}

          {secIdx === 5 && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">🗣️ Speaking Section</div>
              </div>
              <div className="passage">{speakingPrompt}</div>
              <textarea
                className="textarea"
                rows={6}
                placeholder="Write or speak your full response here..."
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
              />
              <button className="btn btn-primary" style={{ marginTop: '0.8rem' }} onClick={handleSpeakingSubmit}>
                Submit Speaking
              </button>
            </div>
          )}

          {secIdx === 6 && (
            <div>
              <div className="card card-glow">
                <div className="card-header">
                  <div className="card-title">🌐 CEFR Level Results</div>
                </div>
                <div className="level-widget">
                  <div className="level-widget-score" style={{ color: overallBand.color }}>
                    {overallScore}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div className="cefr-badge" style={{ color: overallBand.color, background: overallBand.bg }}>
                      {overallBand.label} · {overallBand.desc}
                    </div>
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <div className="card-title">🧠 AI Level Evaluation</div>
                </div>
                {evalReport ? (
                  <div className="ai-box" style={{ whitespace: 'pre-wrap' }}>
                    {evalReport}
                  </div>
                ) : (
                  <div className="loading-state">
                    <div className="spin"></div>
                  </div>
                )}
                <button className="btn btn-primary" style={{ marginTop: '1rem' }} onClick={startTest}>
                  ↺ Retake Assessment
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
