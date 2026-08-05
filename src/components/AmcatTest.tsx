import React, { useState } from 'react';
import { askAI, askAIJSON } from '../lib/ai';

interface AmcatTestProps {
  apiKey: string;
  onRecordResult: (type: string, band: number | null, notes: string, score100?: number) => void;
}

const AMCAT_ROUNDS = ['readaloud', 'repeat', 'sentence', 'reading', 'spoken'] as const;
const AMCAT_ROUND_LABEL = {
  readaloud: 'Read Aloud',
  repeat: 'Repeat Sentence',
  sentence: 'Sentence Build',
  reading: 'Reading',
  spoken: 'Spoken Response',
};

const AMCAT_READALOUD_POOL = [
  "Thank you for calling customer care. How may I assist you today?",
  "Please stay on the line while I verify your account details.",
  "I completely understand your situation and will resolve it immediately.",
  "Could you please confirm your registered mobile number and billing address?",
  "Our technical support team is actively working on a permanent fix.",
  "We appreciate your patience while we process this refund request.",
  "An email confirmation has been dispatched to your primary inbox.",
  "Our customer service representative will follow up with you tomorrow.",
];

const AMCAT_REPEAT_POOL = [
  "Good morning, welcome to our head office.",
  "Please hold the line while I transfer your call.",
  "Your service request has been logged successfully.",
  "Clear and empathetic communication builds customer trust.",
  "We value your feedback and aim to improve continuously.",
  "Please verify your account security PIN before proceeding.",
  "Our billing department operates Monday through Friday.",
  "Thank you for choosing our premium subscription package.",
];

const AMCAT_JUMBLE_POOL = [
  "the customer is always right",
  "please provide your order number",
  "we value your feedback greatly",
  "she solved the complex issue quickly",
  "clear communication builds strong trust",
  "always verify customer identity first",
  "prompt response time improves satisfaction",
  "our team works round the clock",
];

const AMCAT_SPOKEN_POOL = [
  { type: 'JAM', prompt: 'Why is teamwork important in a high-pressure workplace?' },
  { type: 'JAM', prompt: 'Describe an effective way to deal with unexpected challenges.' },
  { type: 'JAM', prompt: 'What qualities define a great customer support agent?' },
  { type: 'Situational', prompt: 'A customer is upset because their order arrived late. Respond as you would on a live call, and offer an empathetic solution.' },
  { type: 'Situational', prompt: 'A customer says they were charged twice for the same billing cycle. Handle the situation professionally.' },
  { type: 'Situational', prompt: 'An elderly caller struggles to navigate the mobile app. Guide them with patience and clarity.' },
];

function shuffleArray<T>(arr: T[]): T[] {
  const newArr = [...arr];
  for (let i = newArr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArr[i], newArr[j]] = [newArr[j], newArr[i]];
  }
  return newArr;
}

function amcatNormWords(s: string) {
  return (s || '').toLowerCase().replace(/[^a-z0-9\s']/g, '').split(/\s+/).filter(Boolean);
}

function amcatWordAccuracy(target: string, said: string) {
  const a = amcatNormWords(target);
  const b = amcatNormWords(said);
  if (!a.length || !b.length) return 0;
  const dp: number[][] = Array(a.length + 1)
    .fill(null)
    .map(() => Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return Math.max(0, Math.round((1 - dp[a.length][b.length] / a.length) * 100));
}

function accColor(acc: number) {
  return acc >= 80 ? 'var(--green)' : acc >= 50 ? 'var(--yellow)' : 'var(--red)';
}

export const AmcatTest: React.FC<AmcatTestProps> = ({ apiKey, onRecordResult }) => {
  const [started, setStarted] = useState(false);
  const [roundIdx, setRoundIdx] = useState<number>(0);
  const [scores, setScores] = useState<Record<string, number | null>>({});
  const [details, setDetails] = useState<Record<string, string>>({});

  // Round sub-states
  const [raQuestions, setRaQuestions] = useState<string[]>(AMCAT_READALOUD_POOL.slice(0, 5));
  const [rpQuestions, setRpQuestions] = useState<string[]>(AMCAT_REPEAT_POOL.slice(0, 5));
  const [jumbleQuestions, setJumbleQuestions] = useState<string[]>(AMCAT_JUMBLE_POOL.slice(0, 5));
  const [spokenPrompts, setSpokenPrompts] = useState<Array<{ type: string; prompt: string }>>(AMCAT_SPOKEN_POOL.slice(0, 5));

  const [raIdx, setRaIdx] = useState(0);
  const [raAccs, setRaAccs] = useState<number[]>([]);
  const [rpIdx, setRpIdx] = useState(0);
  const [rpAccs, setRpAccs] = useState<number[]>([]);
  const [scIdx, setScIdx] = useState(0);
  const [scAccs, setScAccs] = useState<number[]>([]);
  const [scPicked, setScPicked] = useState<string[]>([]);
  const [typedInput, setTypedInput] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [readingPassage, setReadingPassage] = useState<{
    title: string;
    passage: string;
    questions: Array<{ q: string; options: string[]; answer: string; selected?: string }>;
  } | null>(null);
  const [spokenPrompt, setSpokenPrompt] = useState<{ type: string; prompt: string } | null>(null);
  const [aiReport, setAiReport] = useState<string | null>(null);

  const startTest = () => {
    setRaQuestions(shuffleArray(AMCAT_READALOUD_POOL).slice(0, 5));
    setRpQuestions(shuffleArray(AMCAT_REPEAT_POOL).slice(0, 5));
    setJumbleQuestions(shuffleArray(AMCAT_JUMBLE_POOL).slice(0, 5));
    setSpokenPrompts(shuffleArray(AMCAT_SPOKEN_POOL).slice(0, 5));

    setStarted(true);
    setRoundIdx(0);
    setScores({});
    setDetails({});
    setRaIdx(0);
    setRaAccs([]);
    setRpIdx(0);
    setRpAccs([]);
    setScIdx(0);
    setScAccs([]);
    setScPicked([]);
    setTypedInput('');
    setStatusMsg('');
  };

  // --- Round 1: Read Aloud ---
  const handleRaSubmit = (text: string) => {
    if (!text.trim()) return;
    const target = raQuestions[raIdx];
    const acc = amcatWordAccuracy(target, text);
    const newAccs = [...raAccs, acc];
    setRaAccs(newAccs);
    setStatusMsg(`Heard: "${text}" (${acc}% match)`);

    setTimeout(() => {
      setTypedInput('');
      setStatusMsg('');
      if (raIdx + 1 < raQuestions.length) {
        setRaIdx(raIdx + 1);
      } else {
        const avg = Math.round(newAccs.reduce((a, b) => a + b, 0) / newAccs.length);
        setScores((prev) => ({ ...prev, readaloud: avg }));
        setDetails((prev) => ({ ...prev, readaloud: `${avg}% word accuracy across 5 sentences` }));
        setRoundIdx(1);
      }
    }, 1200);
  };

  // --- Round 2: Repeat Sentence ---
  const playRepeatAudio = (index: number) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(rpQuestions[index]);
    utt.rate = 0.95;
    window.speechSynthesis.speak(utt);
  };

  const handleRpSubmit = (text: string) => {
    if (!text.trim()) return;
    const target = rpQuestions[rpIdx];
    const acc = amcatWordAccuracy(target, text);
    const newAccs = [...rpAccs, acc];
    setRpAccs(newAccs);
    setStatusMsg(`Heard: "${text}" (${acc}% match)`);

    setTimeout(() => {
      setTypedInput('');
      setStatusMsg('');
      if (rpIdx + 1 < rpQuestions.length) {
        setRpIdx(rpIdx + 1);
      } else {
        const avg = Math.round(newAccs.reduce((a, b) => a + b, 0) / newAccs.length);
        setScores((prev) => ({ ...prev, repeat: avg }));
        setDetails((prev) => ({ ...prev, repeat: `${avg}% accuracy repeating 5 sentences` }));
        setRoundIdx(2);
      }
    }, 1200);
  };

  // --- Round 3: Sentence Construction ---
  const targetSc = jumbleQuestions[scIdx] || '';
  const scWords = targetSc.split(' ');

  const handleScCheck = () => {
    const built = scPicked.join(' ').toLowerCase();
    const correct = built === targetSc.toLowerCase();
    const acc = correct ? 100 : amcatWordAccuracy(targetSc, scPicked.join(' '));
    const newAccs = [...scAccs, acc];
    setScAccs(newAccs);

    setTimeout(() => {
      setScPicked([]);
      if (scIdx + 1 < jumbleQuestions.length) {
        setScIdx(scIdx + 1);
      } else {
        const avg = Math.round(newAccs.reduce((a, b) => a + b, 0) / newAccs.length);
        setScores((prev) => ({ ...prev, sentence: avg }));
        setDetails((prev) => ({ ...prev, sentence: `${avg}% correct sentence ordering across 5 items` }));
        setRoundIdx(3);
        loadReadingPassage();
      }
    }, 1200);
  };

  // --- Round 4: Reading Comprehension ---
  const loadReadingPassage = async () => {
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
              'Generate a short workplace English reading passage (150-200 words) suitable for an AMCAT/Versant employability test with 3 comprehension questions. Return JSON: {"title":"...","passage":"...","questions":[{"q":"...","options":["A. ...","B. ...","C. ...","D. ..."],"answer":"A"}]}',
          },
        ],
        apiKey
      );
      setReadingPassage({
        title: data.title || 'Workplace Reading',
        passage: data.passage || '',
        questions: (data.questions || []).map((q) => ({ ...q })),
      });
    } catch {
      setReadingPassage({
        title: 'Customer Service Policy',
        passage:
          'Clear communication is vital for handling customer requests efficiently. Always listen carefully before offering a solution.',
        questions: [
          {
            q: 'What is vital for handling customer requests?',
            options: ['A. Fast typing', 'B. Clear communication', 'C. Discount offers', 'D. Short calls'],
            answer: 'B',
          },
        ],
      });
    } finally {
      setLoading(false);
    }
  };

  const handleReadingSubmit = () => {
    if (!readingPassage) return;
    let correct = 0;
    readingPassage.questions.forEach((q) => {
      if (q.selected === q.answer) correct++;
    });
    const pct = Math.round((correct / (readingPassage.questions.length || 1)) * 100);
    setScores((prev) => ({ ...prev, reading: pct }));
    setDetails((prev) => ({ ...prev, reading: `${correct}/${readingPassage.questions.length} correct` }));

    // Prepare Round 5
    const prompt = spokenPrompts[Math.floor(Math.random() * spokenPrompts.length)];
    setSpokenPrompt(prompt);
    setTypedInput('');
    setRoundIdx(4);
  };

  // --- Round 5: Spoken Response ---
  const handleSpokenSubmit = async (text: string) => {
    if (!text.trim() || !spokenPrompt) return;
    setLoading(true);

    try {
      const data = await askAIJSON<{
        fluency: number;
        vocabulary: number;
        grammar: number;
        relevance: number;
        overall: number;
        feedback: string;
      }>(
        [
          {
            role: 'user',
            content: `Score this spoken response for a BPO voice-process test. Prompt: "${spokenPrompt.prompt}". Response: "${text}". Return JSON: {"fluency":80,"vocabulary":75,"grammar":80,"relevance":85,"overall":80,"feedback":"2-3 sentence feedback"}`,
          },
        ],
        apiKey
      );

      const overall = data.overall || Math.round(((data.fluency || 70) + (data.vocabulary || 70) + (data.grammar || 70) + (data.relevance || 70)) / 4);
      const newScores = { ...scores, spoken: overall };
      const newDetails = { ...details, spoken: data.feedback || 'Good spoken response.' };
      setScores(newScores);
      setDetails(newDetails);

      finishTest(newScores, newDetails);
    } catch {
      const newScores = { ...scores, spoken: 75 };
      const newDetails = { ...details, spoken: 'Completed spoken response.' };
      setScores(newScores);
      setDetails(newDetails);
      finishTest(newScores, newDetails);
    } finally {
      setLoading(false);
    }
  };

  const finishTest = async (finalScores: Record<string, number | null>, finalDetails: Record<string, string>) => {
    const weights: Record<string, number> = {
      readaloud: 0.2,
      repeat: 0.15,
      sentence: 0.15,
      reading: 0.25,
      spoken: 0.25,
    };

    let overall = 0;
    let wsum = 0;
    Object.keys(weights).forEach((k) => {
      if (finalScores[k] != null) {
        overall += finalScores[k]! * weights[k];
        wsum += weights[k];
      }
    });

    const compositeScore = wsum ? Math.round(overall / wsum) : 70;
    setRoundIdx(5);

    onRecordResult('AMCAT Employability Test', null, `Score ${compositeScore}/100`, compositeScore);

    // AI summary
    try {
      const report = await askAI(
        [
          {
            role: 'user',
            content: `Evaluate candidate's AMCAT voice-process test results: Overall Score ${compositeScore}/100. Breakdown:\n- Read Aloud: ${finalScores.readaloud}%\n- Repeat Sentence: ${finalScores.repeat}%\n- Sentence Build: ${finalScores.sentence}%\n- Reading: ${finalScores.reading}%\n- Spoken: ${finalScores.spoken}%\nProvide a concise 3-paragraph evaluation covering overall verdict, key strengths, and job readiness recommendation.`,
          },
        ],
        apiKey
      );
      setAiReport(report);
    } catch {
      setAiReport('Demonstrates solid readiness for customer service and voice-process roles.');
    }
  };

  if (!started) {
    return (
      <div className="page active">
        <div className="page-header">
          <div className="page-title">🎯 AMCAT-Style English &amp; Speaking Test</div>
          <div className="page-subtitle">
            Simulates spoken-English assessments used for BPO &amp; voice-process hiring (AMCAT, Versant).
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">📋 How This Test Works</div>
            <span className="tag tag-blue">~12-15 min</span>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: 1.9 }}>
            1️⃣ <strong>Read Aloud</strong> — 5 sentences scored on word accuracy<br />
            2️⃣ <strong>Repeat Sentence</strong> — listen &amp; repeat exactly<br />
            3️⃣ <strong>Sentence Construction</strong> — reorder jumbled words<br />
            4️⃣ <strong>Reading Comprehension</strong> — passage &amp; questions<br />
            5️⃣ <strong>Spoken Response</strong> — 45-second response on a JAM/situational prompt
          </p>
          <button className="btn btn-primary" style={{ marginTop: '1rem' }} onClick={startTest}>
            ▶ Start Full Test
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page active">
      <div className="page-header">
        <div className="page-title">🎯 AMCAT-Style Employability Test</div>
      </div>

      <div className="amcat-progress">
        {AMCAT_ROUNDS.map((r, i) => (
          <div
            key={r}
            className={`amcat-step ${i === roundIdx ? 'active' : i < roundIdx ? 'done' : ''}`}
          >
            {i + 1}. {AMCAT_ROUND_LABEL[r]}
          </div>
        ))}
      </div>

      {roundIdx === 0 && (
        <div className="card card-glow">
          <div className="card-header">
            <div className="card-title">🗣️ Read Aloud — {raIdx + 1}/5</div>
            <span className="tag tag-blue">Round 1</span>
          </div>
          <div className="passage" style={{ fontSize: '1.1rem', textAlign: 'center', fontStyle: 'italic', maxHeight: 'none' }}>
            "{raQuestions[raIdx]}"
          </div>
          <textarea
            className="textarea"
            rows={3}
            placeholder="Type what you read or speak aloud..."
            value={typedInput}
            onChange={(e) => setTypedInput(e.target.value)}
          />
          {statusMsg && <div style={{ fontSize: '0.82rem', color: 'var(--blue2)', margin: '0.4rem 0' }}>{statusMsg}</div>}
          <button className="btn btn-primary" style={{ marginTop: '0.6rem' }} onClick={() => handleRaSubmit(typedInput)}>
            Submit &amp; Next
          </button>
        </div>
      )}

      {roundIdx === 1 && (
        <div className="card card-glow">
          <div className="card-header">
            <div className="card-title">👂 Repeat Sentence — {rpIdx + 1}/5</div>
            <span className="tag tag-blue">Round 2</span>
          </div>
          <div style={{ textAlign: 'center', margin: '0.8rem 0' }}>
            <button className="btn btn-outline" onClick={() => playRepeatAudio(rpIdx)}>
              ▶ Play Sentence Audio
            </button>
          </div>
          <textarea
            className="textarea"
            rows={3}
            placeholder="Type the sentence you heard..."
            value={typedInput}
            onChange={(e) => setTypedInput(e.target.value)}
          />
          {statusMsg && <div style={{ fontSize: '0.82rem', color: 'var(--blue2)', margin: '0.4rem 0' }}>{statusMsg}</div>}
          <button className="btn btn-primary" style={{ marginTop: '0.6rem' }} onClick={() => handleRpSubmit(typedInput)}>
            Submit &amp; Next
          </button>
        </div>
      )}

      {roundIdx === 2 && (
        <div className="card card-glow">
          <div className="card-header">
            <div className="card-title">🧩 Sentence Construction — {scIdx + 1}/5</div>
            <span className="tag tag-yellow">Round 3</span>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            Tap the word chips in the correct order:
          </p>
          <div style={{ minHeight: 44, padding: '0.6rem', background: 'var(--bg2)', borderRadius: 8, border: '1px dashed var(--border2)', margin: '0.8rem 0' }}>
            {scPicked.map((w, i) => (
              <span key={i} className="word-chip" style={{ cursor: 'default' }}>
                {w}
              </span>
            ))}
          </div>
          <div>
            {scWords
              .slice()
              .sort()
              .map((w, i) => (
                <span
                  key={i}
                  className={`word-chip ${scPicked.includes(w) ? 'used' : ''}`}
                  onClick={() => !scPicked.includes(w) && setScPicked([...scPicked, w])}
                >
                  {w}
                </span>
              ))}
          </div>
          <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.8rem' }}>
            <button className="btn btn-outline btn-sm" onClick={() => setScPicked([])}>
              ↺ Reset
            </button>
            <button className="btn btn-primary btn-sm" onClick={handleScCheck}>
              Check &amp; Next
            </button>
          </div>
        </div>
      )}

      {roundIdx === 3 && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">📖 Reading Comprehension</div>
            <span className="tag tag-yellow">Round 4</span>
          </div>
          {loading || !readingPassage ? (
            <div className="loading-state">
              <div className="spin spin-lg"></div>
              <p>Generating reading passage...</p>
            </div>
          ) : (
            <div>
              <div className="passage">{readingPassage.passage}</div>
              {readingPassage.questions.map((q, qi) => (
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
                          const updated = [...readingPassage.questions];
                          updated[qi].selected = letter;
                          setReadingPassage({ ...readingPassage, questions: updated });
                        }}
                      >
                        <span className="mcq-letter">{letter}</span>
                        {opt.slice(3)}
                      </div>
                    );
                  })}
                </div>
              ))}
              <button className="btn btn-primary" onClick={handleReadingSubmit}>
                Submit Answers
              </button>
            </div>
          )}
        </div>
      )}

      {roundIdx === 4 && (
        <div className="card card-glow">
          <div className="card-header">
            <div className="card-title">🎙️ Spoken Response ({spokenPrompt?.type})</div>
            <span className="tag tag-purple">Round 5</span>
          </div>
          <div className="passage" style={{ fontStyle: 'italic', fontWeight: 600 }}>
            "{spokenPrompt?.prompt}"
          </div>
          <textarea
            className="textarea"
            rows={5}
            placeholder="Write or speak your full response here..."
            value={typedInput}
            onChange={(e) => setTypedInput(e.target.value)}
          />
          <button
            className="btn btn-primary"
            style={{ marginTop: '0.8rem' }}
            disabled={loading}
            onClick={() => handleSpokenSubmit(typedInput)}
          >
            {loading ? 'AI Scoring...' : 'Submit Response'}
          </button>
        </div>
      )}

      {roundIdx === 5 && (
        <div>
          <div className="card card-glow">
            <div className="card-header">
              <div className="card-title">📊 AMCAT Employability Report</div>
            </div>
            <div className="band-meter">
              <div className="band-big" style={{ color: 'var(--green)' }}>
                {Math.round(
                  ((scores.readaloud || 70) * 0.2 +
                    (scores.repeat || 70) * 0.15 +
                    (scores.sentence || 70) * 0.15 +
                    (scores.reading || 70) * 0.25 +
                    (scores.spoken || 70) * 0.25)
                )}
              </div>
              <div className="band-info">
                <div className="band-bar-label">Composite Employability Score / 100</div>
                <div className="band-bar">
                  <div
                    className="band-bar-fill"
                    style={{
                      width: `${Math.round(
                        (scores.readaloud || 70) * 0.2 +
                          (scores.repeat || 70) * 0.15 +
                          (scores.sentence || 70) * 0.15 +
                          (scores.reading || 70) * 0.25 +
                          (scores.spoken || 70) * 0.25
                      )}%`,
                      background: 'var(--green)',
                    }}
                  ></div>
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">🧾 Round Breakdown</div>
            </div>
            {Object.keys(AMCAT_ROUND_LABEL).map((k) => (
              <div key={k} className="skill-contrib-row">
                <span>{AMCAT_ROUND_LABEL[k as keyof typeof AMCAT_ROUND_LABEL]}</span>
                <span style={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, color: accColor(scores[k] || 0) }}>
                  {scores[k] != null ? `${scores[k]}%` : '—'}
                </span>
              </div>
            ))}
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">🧠 AI Evaluation</div>
            </div>
            {aiReport ? (
              <div className="ai-box" style={{ whitespace: 'pre-wrap' }}>
                {aiReport}
              </div>
            ) : (
              <div className="loading-state">
                <div className="spin"></div>
              </div>
            )}
            <div style={{ marginTop: '1rem', display: 'flex', gap: '0.6rem' }}>
              <button className="btn btn-primary" onClick={startTest}>
                ↺ Retake Test
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
