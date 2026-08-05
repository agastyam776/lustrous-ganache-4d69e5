import React, { useState, useEffect } from 'react';
import { askAI, askAIJSON } from '../lib/ai';

interface SpeakingModuleProps {
  apiKey: string;
  targetBand: string;
  onRecordResult: (type: string, band: number, notes: string) => void;
}

export const SpeakingModule: React.FC<SpeakingModuleProps> = ({
  apiKey,
  targetBand,
  onRecordResult,
}) => {
  const [activePart, setActivePart] = useState<'p1' | 'p2' | 'p3'>('p1');

  // Part 1 states
  const [p1Question, setP1Question] = useState('What do you like to do in your free time?');
  const [p1Answer, setP1Answer] = useState('');
  const [p1Loading, setP1Loading] = useState(false);
  const [p1Result, setP1Result] = useState<string | null>(null);

  // Part 2 Cue card states
  const [cueCard, setCueCard] = useState<{ topic: string; points: string[] }>({
    topic: 'Describe a skill you learned recently that was difficult.',
    points: ['What the skill is', 'Why you decided to learn it', 'How you learned it', 'Explain why it was difficult'],
  });
  const [p2Answer, setP2Answer] = useState('');
  const [p2Loading, setP2Loading] = useState(false);
  const [p2Result, setP2Result] = useState<string | null>(null);

  // Timer states
  const [timerVal, setTimerVal] = useState(120);
  const [timerLabel, setTimerLabel] = useState('Ready');
  const [timerActive, setTimerActive] = useState(false);

  // Part 3 states
  const [p3Question, setP3Question] = useState('How has modern technology changed the way people spend their leisure time?');
  const [p3Answer, setP3Answer] = useState('');
  const [p3Loading, setP3Loading] = useState(false);
  const [p3Result, setP3Result] = useState<string | null>(null);

  useEffect(() => {
    // Generate initial dynamic non-scripted questions on mount
    const seedTopics = ['technology', 'travel', 'hobbies', 'environment', 'work & career', 'food & culture', 'sports', 'art & music'];
    const randomTopic = seedTopics[Math.floor(Math.random() * seedTopics.length)];

    askAI(
      [{ role: 'user', content: `Generate a fresh, unique IELTS Speaking Part 1 question about ${randomTopic}. Just the question text.` }],
      apiKey,
      { temperature: 0.95 }
    ).then((q) => {
      if (q) setP1Question(q.trim());
    }).catch(() => {});

    askAI(
      [{ role: 'user', content: `Generate a fresh, unique IELTS Speaking Part 3 discussion question related to ${randomTopic}. Just the question text.` }],
      apiKey,
      { temperature: 0.95 }
    ).then((q) => {
      if (q) setP3Question(q.trim());
    }).catch(() => {});
  }, [apiKey]);

  useEffect(() => {
    let interval: any = null;
    if (timerActive && timerVal > 0) {
      interval = setInterval(() => {
        setTimerVal((prev) => prev - 1);
      }, 1000);
    } else if (timerVal === 0 && timerActive) {
      setTimerActive(false);
      setTimerLabel("Time's up!");
    }
    return () => clearInterval(interval);
  }, [timerActive, timerVal]);

  const runTimer = (seconds: number, label: string) => {
    setTimerVal(seconds);
    setTimerLabel(label);
    setTimerActive(true);
  };

  const genQuestion = async (part: 'p1' | 'p3') => {
    if (part === 'p1') {
      setP1Loading(true);
      try {
        const q = await askAI(
          [{ role: 'user', content: 'Generate one IELTS Speaking Part 1 personal question about hobbies, daily life, or hometown. Just the question.' }],
          apiKey,
          { temperature: 0.9 }
        );
        setP1Question(q);
      } catch (e: any) {
        setP1Question(`Failed to generate question: ${e.message}`);
      } finally {
        setP1Loading(false);
      }
    } else {
      setP3Loading(true);
      try {
        const q = await askAI(
          [{ role: 'user', content: 'Generate one IELTS Speaking Part 3 abstract discussion question requiring critical thinking. Just the question.' }],
          apiKey,
          { temperature: 0.9 }
        );
        setP3Question(q);
      } catch (e: any) {
        setP3Question(`Failed to generate question: ${e.message}`);
      } finally {
        setP3Loading(false);
      }
    }
  };

  const genCueCard = async () => {
    setP2Loading(true);
    try {
      const data = await askAIJSON<{ topic: string; points: string[] }>(
        [
          {
            role: 'user',
            content:
              'Generate an IELTS Speaking Part 2 cue card. Return JSON: {"topic":"Describe a person who has influenced you","points":["Who this person is","How you know them","What they did","Why they influenced you"]}',
          },
        ],
        apiKey
      );
      setCueCard({
        topic: data.topic || 'Describe a memorable journey you took.',
        points: data.points || ['Where you went', 'Who you went with', 'What you did', 'Why it was memorable'],
      });
    } catch {
      setCueCard({
        topic: 'Describe a skill you would like to learn.',
        points: ['What the skill is', 'Why you want to learn it', 'How you plan to learn it', 'Explain why it is useful'],
      });
    } finally {
      setP2Loading(false);
    }
  };

  const evalSpeaking = async (part: 'p1' | 'p2' | 'p3') => {
    const text = part === 'p1' ? p1Answer : part === 'p2' ? p2Answer : p3Answer;
    const question = part === 'p1' ? p1Question : part === 'p2' ? cueCard.topic : p3Question;

    if (!text.trim()) {
      alert('Please enter your response before submitting.');
      return;
    }

    if (part === 'p1') setP1Loading(true);
    else if (part === 'p2') setP2Loading(true);
    else setP3Loading(true);

    try {
      const feedback = await askAI(
        [
          {
            role: 'user',
            content: `Evaluate this IELTS Speaking Part ${part.slice(-1)} answer:\n\nQuestion/Topic: ${question}\n\nAnswer: ${text}\n\nProvide:\n1. Band scores: Fluency X/9, Lexical Resource X/9, Grammar X/9, Overall X.X/9\n2. Key strengths\n3. Key areas to improve\n4. One improved sentence at Band ${targetBand} level`,
          },
        ],
        apiKey
      );

      const bandMatch = feedback.match(/overall.*?(\d+\.?\d*)/i);
      const band = bandMatch ? parseFloat(bandMatch[1]) : 7.0;

      if (part === 'p1') {
        setP1Result(feedback);
        onRecordResult('Speaking Part 1', band, 'AI evaluation');
      } else if (part === 'p2') {
        setP2Result(feedback);
        onRecordResult('Speaking Part 2', band, 'AI evaluation');
      } else {
        setP3Result(feedback);
        onRecordResult('Speaking Part 3', band, 'AI evaluation');
      }
    } catch (e: any) {
      const err = `Error: ${e.message}`;
      if (part === 'p1') setP1Result(err);
      else if (part === 'p2') setP2Result(err);
      else setP3Result(err);
    } finally {
      setP1Loading(false);
      setP2Loading(false);
      setP3Loading(false);
    }
  };

  const modelAnswer = async (part: 'p1' | 'p2' | 'p3') => {
    const question = part === 'p1' ? p1Question : part === 'p2' ? cueCard.topic : p3Question;

    if (part === 'p1') setP1Loading(true);
    else if (part === 'p2') setP2Loading(true);
    else setP3Loading(true);

    try {
      const model = await askAI(
        [
          {
            role: 'user',
            content: `Write a Band ${targetBand} model spoken answer for IELTS Speaking Part ${part.slice(-1)} on: "${question}". Include discourse markers and advanced vocabulary.`,
          },
        ],
        apiKey
      );

      const text = `🌟 Band ${targetBand} Model Answer:\n\n${model}`;
      if (part === 'p1') setP1Result(text);
      else if (part === 'p2') setP2Result(text);
      else setP3Result(text);
    } catch (e: any) {
      alert(`Error: ${e.message}`);
    } finally {
      setP1Loading(false);
      setP2Loading(false);
      setP3Loading(false);
    }
  };

  const minutes = Math.floor(timerVal / 60);
  const seconds = timerVal % 60;

  return (
    <div className="page active">
      <div className="page-header">
        <div className="page-title">🗣️ Speaking Practice</div>
        <div className="page-subtitle">
          Type or speak your answers. AI scores you like an official IELTS examiner.
        </div>
      </div>

      <div className="tabs">
        <div className={`tab ${activePart === 'p1' ? 'active' : ''}`} onClick={() => setActivePart('p1')}>
          Part 1
        </div>
        <div className={`tab ${activePart === 'p2' ? 'active' : ''}`} onClick={() => setActivePart('p2')}>
          Part 2 Cue Card
        </div>
        <div className={`tab ${activePart === 'p3' ? 'active' : ''}`} onClick={() => setActivePart('p3')}>
          Part 3 Discussion
        </div>
      </div>

      {activePart === 'p1' && (
        <div>
          <div className="card">
            <div className="card-header">
              <div className="card-title">💬 Part 1 Question</div>
              <button className="btn btn-outline btn-sm" disabled={p1Loading} onClick={() => genQuestion('p1')}>
                🎲 New
              </button>
            </div>
            <div className="passage" style={{ maxHeight: 80, fontSize: '1rem', fontStyle: 'italic', textAlign: 'center' }}>
              {p1Question}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Your Answer</div>
            </div>
            <textarea
              className="textarea"
              rows={5}
              placeholder="Write or paste your spoken answer here..."
              value={p1Answer}
              onChange={(e) => setP1Answer(e.target.value)}
            />
            <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.7rem', flexWrap: 'wrap' }}>
              <button className="btn btn-primary" disabled={p1Loading} onClick={() => evalSpeaking('p1')}>
                🤖 Evaluate
              </button>
              <button className="btn btn-outline" disabled={p1Loading} onClick={() => modelAnswer('p1')}>
                🌟 Model Answer
              </button>
            </div>
          </div>

          {p1Loading && (
            <div className="card">
              <div className="loading-state">
                <div className="spin spin-lg"></div>
                <p>AI is thinking...</p>
              </div>
            </div>
          )}

          {p1Result && !p1Loading && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">📊 Part 1 Feedback</div>
              </div>
              <div className="ai-box" style={{ whitespace: 'pre-wrap' }}>
                {p1Result}
              </div>
            </div>
          )}
        </div>
      )}

      {activePart === 'p2' && (
        <div>
          <div className="cue-card">
            <div className="cue-label">🎴 IELTS Cue Card</div>
            <div className="cue-topic">{cueCard.topic}</div>
            <ul className="cue-points">
              {cueCard.points.map((p, idx) => (
                <li key={idx}>{p}</li>
              ))}
            </ul>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">⏱️ Timer</div>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                <button className="btn btn-outline btn-sm" disabled={p2Loading} onClick={genCueCard}>
                  🎲 New Card
                </button>
                <button className="btn btn-outline btn-sm" onClick={() => runTimer(60, 'Preparation')}>
                  ▶ 1m Prep
                </button>
                <button className="btn btn-outline btn-sm" onClick={() => runTimer(120, 'Speaking')}>
                  ▶ 2m Speak
                </button>
              </div>
            </div>

            <div className="timer-ring-wrap">
              <div className={`timer-val ${timerVal <= 10 ? 'danger' : timerVal <= 30 ? 'warn' : ''}`}>
                {minutes}:{String(seconds).padStart(2, '0')}
              </div>
              <div className="timer-label">{timerLabel}</div>
            </div>

            <textarea
              className="textarea"
              rows={7}
              placeholder="Write your 2-minute talk response here..."
              value={p2Answer}
              onChange={(e) => setP2Answer(e.target.value)}
            />

            <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.7rem', flexWrap: 'wrap' }}>
              <button className="btn btn-primary" disabled={p2Loading} onClick={() => evalSpeaking('p2')}>
                🤖 Evaluate
              </button>
              <button className="btn btn-outline" disabled={p2Loading} onClick={() => modelAnswer('p2')}>
                🌟 Model Answer
              </button>
            </div>
          </div>

          {p2Loading && (
            <div className="card">
              <div className="loading-state">
                <div className="spin spin-lg"></div>
                <p>AI is thinking...</p>
              </div>
            </div>
          )}

          {p2Result && !p2Loading && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">📊 Part 2 Feedback</div>
              </div>
              <div className="ai-box" style={{ whitespace: 'pre-wrap' }}>
                {p2Result}
              </div>
            </div>
          )}
        </div>
      )}

      {activePart === 'p3' && (
        <div>
          <div className="card">
            <div className="card-header">
              <div className="card-title">🧠 Part 3 — Abstract Discussion</div>
              <button className="btn btn-outline btn-sm" disabled={p3Loading} onClick={() => genQuestion('p3')}>
                🎲 New
              </button>
            </div>
            <div className="passage" style={{ maxHeight: 90, fontStyle: 'italic' }}>
              {p3Question}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Extended Answer</div>
              <span className="tag tag-blue">Aim 2-3 mins</span>
            </div>
            <textarea
              className="textarea"
              rows={7}
              placeholder="Give a detailed, well-structured answer..."
              value={p3Answer}
              onChange={(e) => setP3Answer(e.target.value)}
            />
            <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.7rem', flexWrap: 'wrap' }}>
              <button className="btn btn-primary" disabled={p3Loading} onClick={() => evalSpeaking('p3')}>
                🤖 Evaluate
              </button>
              <button className="btn btn-outline" disabled={p3Loading} onClick={() => modelAnswer('p3')}>
                🌟 Model Answer
              </button>
            </div>
          </div>

          {p3Loading && (
            <div className="card">
              <div className="loading-state">
                <div className="spin spin-lg"></div>
                <p>AI is thinking...</p>
              </div>
            </div>
          )}

          {p3Result && !p3Loading && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">📊 Part 3 Feedback</div>
              </div>
              <div className="ai-box" style={{ whitespace: 'pre-wrap' }}>
                {p3Result}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
