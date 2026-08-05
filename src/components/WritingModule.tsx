import React, { useState } from 'react';
import { askAI } from '../lib/ai';

interface WritingModuleProps {
  apiKey: string;
  targetBand: string;
  onRecordResult: (type: string, band: number, notes: string) => void;
}

export const WritingModule: React.FC<WritingModuleProps> = ({
  apiKey,
  targetBand,
  onRecordResult,
}) => {
  const [activeTask, setActiveTask] = useState<'t1' | 't2'>('t1');

  // Task 1 states
  const [t1Type, setT1Type] = useState('academic');
  const [t1Prompt, setT1Prompt] = useState(
    'The chart below shows the percentage of households with access to the internet in three countries between 2010 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.'
  );
  const [t1Text, setT1Text] = useState('');
  const [t1Loading, setT1Loading] = useState(false);
  const [t1Result, setT1Result] = useState<{ feedback: string; band?: number } | null>(null);

  // Task 2 states
  const [t2Type, setT2Type] = useState('opinion');
  const [t2Prompt, setT2Prompt] = useState(
    'Some people believe that artificial intelligence will eventually replace human workers in most industries. To what extent do you agree or disagree?'
  );
  const [t2Text, setT2Text] = useState('');
  const [t2Loading, setT2Loading] = useState(false);
  const [t2Result, setT2Result] = useState<{ feedback: string; band?: number } | null>(null);

  const t1WordCount = t1Text.trim().split(/\s+/).filter(Boolean).length;
  const t2WordCount = t2Text.trim().split(/\s+/).filter(Boolean).length;

  React.useEffect(() => {
    // Generate fresh non-scripted writing topics on mount
    askAI(
      [{ role: 'user', content: `Generate a fresh, unique IELTS Writing Task 2 opinion or discussion question about modern life or technology. Just the essay prompt.` }],
      apiKey,
      { temperature: 0.95 }
    ).then((q) => {
      if (q) setT2Prompt(q.trim());
    }).catch(() => {});
  }, [apiKey]);

  const generatePrompt = async (task: 't1' | 't2') => {
    if (task === 't1') {
      setT1Loading(true);
      try {
        const prompt = `Generate one realistic IELTS Writing Task 1 ${t1Type} question. If academic, describe a graph/chart/diagram. If general training, write a letter task. Just the question, no answer.`;
        const q = await askAI([{ role: 'user', content: prompt }], apiKey, { temperature: 0.9 });
        setT1Prompt(q);
      } catch (e: any) {
        setT1Prompt(`Failed to generate prompt: ${e.message}`);
      } finally {
        setT1Loading(false);
      }
    } else {
      setT2Loading(true);
      try {
        const prompt = `Generate one realistic IELTS Writing Task 2 ${t2Type} essay question on a current global topic. Just the question (2-3 sentences), no answer.`;
        const q = await askAI([{ role: 'user', content: prompt }], apiKey, { temperature: 0.9 });
        setT2Prompt(q);
      } catch (e: any) {
        setT2Prompt(`Failed to generate prompt: ${e.message}`);
      } finally {
        setT2Loading(false);
      }
    }
  };

  const evalWriting = async (task: 't1' | 't2') => {
    const text = task === 't1' ? t1Text : t2Text;
    const prompt = task === 't1' ? t1Prompt : t2Prompt;
    const wordCount = task === 't1' ? t1WordCount : t2WordCount;

    if (wordCount < 20) {
      alert('Please write at least a few sentences before submitting for evaluation.');
      return;
    }

    if (task === 't1') setT1Loading(true);
    else setT2Loading(true);

    try {
      const feedback = await askAI(
        [
          {
            role: 'user',
            content: `You are an expert IELTS examiner. Evaluate this ${task === 't1' ? 'Task 1' : 'Task 2'} response.\n\nQuestion: ${prompt}\n\nResponse (${wordCount} words):\n${text}\n\nProvide:\n1. Band scores for each criterion:\n   - Task Achievement/Response: X/9\n   - Coherence & Cohesion: X/9\n   - Lexical Resource: X/9\n   - Grammatical Range & Accuracy: X/9\n   - Overall Band: X.X\n2. Detailed feedback on strengths\n3. Key areas to improve (3 specific points)\n4. One sentence from their text + how to improve it to Band ${targetBand} level`,
          },
        ],
        apiKey,
        {
          model: 'gemini-3.1-pro-preview',
          useThinking: true,
          thinkingLevel: 'HIGH',
        }
      );

      const bandMatch = feedback.match(/overall.*?(\d+\.?\d*)/i);
      const band = bandMatch ? parseFloat(bandMatch[1]) : 7.0;

      if (task === 't1') {
        setT1Result({ feedback, band });
        onRecordResult('Writing Task 1', band, 'AI evaluation');
      } else {
        setT2Result({ feedback, band });
        onRecordResult('Writing Task 2', band, 'AI evaluation');
      }
    } catch (e: any) {
      if (task === 't1') setT1Result({ feedback: `Error: ${e.message}` });
      else setT2Result({ feedback: `Error: ${e.message}` });
    } finally {
      setT1Loading(false);
      setT2Loading(false);
    }
  };

  const improveWriting = async (task: 't1' | 't2') => {
    const text = task === 't1' ? t1Text : t2Text;
    if (!text.trim()) return;

    if (task === 't1') setT1Loading(true);
    else setT2Loading(true);

    try {
      const improved = await askAI(
        [
          {
            role: 'user',
            content: `Rewrite this IELTS ${task === 't1' ? 'Task 1' : 'Task 2'} response at Band ${targetBand} level. Maintain original key ideas, but upgrade vocabulary, sentence complexity, and cohesion. Show the improved text:\n\n${text}`,
          },
        ],
        apiKey
      );

      if (task === 't1') setT1Result({ feedback: `✨ Band ${targetBand} Improved Version:\n\n${improved}` });
      else setT2Result({ feedback: `✨ Band ${targetBand} Improved Version:\n\n${improved}` });
    } catch (e: any) {
      alert(`Error: ${e.message}`);
    } finally {
      setT1Loading(false);
      setT2Loading(false);
    }
  };

  const modelAnswer = async (task: 't1' | 't2') => {
    const prompt = task === 't1' ? t1Prompt : t2Prompt;
    if (task === 't1') setT1Loading(true);
    else setT2Loading(true);

    try {
      const answer = await askAI(
        [
          {
            role: 'user',
            content: `Write a Band ${targetBand} model answer for this IELTS ${task === 't1' ? 'Task 1' : 'Task 2'} question. Include examiner comments in [brackets]. Question: ${prompt}`,
          },
        ],
        apiKey
      );

      if (task === 't1') setT1Result({ feedback: `🌟 Band ${targetBand} Model Answer:\n\n${answer}` });
      else setT2Result({ feedback: `🌟 Band ${targetBand} Model Answer:\n\n${answer}` });
    } catch (e: any) {
      alert(`Error: ${e.message}`);
    } finally {
      setT1Loading(false);
      setT2Loading(false);
    }
  };

  return (
    <div className="page active">
      <div className="page-header">
        <div className="page-title">✍️ Writing Practice</div>
        <div className="page-subtitle">
          AI evaluates using official IELTS criteria: Task Achievement, Coherence, Lexical Resource, Grammar.
        </div>
      </div>

      <div className="tabs">
        <div
          className={`tab ${activeTask === 't1' ? 'active' : ''}`}
          onClick={() => setActiveTask('t1')}
        >
          Task 1 — Report/Letter
        </div>
        <div
          className={`tab ${activeTask === 't2' ? 'active' : ''}`}
          onClick={() => setActiveTask('t2')}
        >
          Task 2 — Essay
        </div>
      </div>

      {activeTask === 't1' ? (
        <div>
          <div className="card">
            <div className="card-header">
              <div className="card-title">📋 Task 1 Prompt</div>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                <select
                  className="sel-input"
                  value={t1Type}
                  onChange={(e) => setT1Type(e.target.value)}
                >
                  <option value="academic">Academic</option>
                  <option value="general">General Training</option>
                </select>
                <button
                  className="btn btn-outline btn-sm"
                  disabled={t1Loading}
                  onClick={() => generatePrompt('t1')}
                >
                  🎲 Generate
                </button>
              </div>
            </div>
            <div className="passage" style={{ maxHeight: 110, fontStyle: 'italic' }}>
              {t1Prompt}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">✍️ Your Response</div>
              <span className="tag tag-yellow">Min 150 words</span>
            </div>
            <textarea
              className="textarea"
              rows={10}
              placeholder="Write your Task 1 response here..."
              value={t1Text}
              onChange={(e) => setT1Text(e.target.value)}
            />
            <div className={`word-count ${t1WordCount >= 150 ? 'ok' : ''}`}>
              {t1WordCount} / 150 words
            </div>
            <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.7rem', flexWrap: 'wrap' }}>
              <button
                className="btn btn-primary"
                disabled={t1Loading}
                onClick={() => evalWriting('t1')}
              >
                🤖 Evaluate
              </button>
              <button
                className="btn btn-outline"
                disabled={t1Loading}
                onClick={() => improveWriting('t1')}
              >
                ✨ Improve
              </button>
              <button
                className="btn btn-outline"
                disabled={t1Loading}
                onClick={() => modelAnswer('t1')}
              >
                🌟 Model Answer
              </button>
            </div>
          </div>

          {t1Loading && (
            <div className="card">
              <div className="loading-state">
                <div className="spin spin-lg"></div>
                <p>AI is processing your request...</p>
              </div>
            </div>
          )}

          {t1Result && !t1Loading && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">📊 Task 1 Feedback</div>
                {t1Result.band && (
                  <span className="tag tag-green">Band {t1Result.band.toFixed(1)}</span>
                )}
              </div>
              <div className="ai-box" style={{ whitespace: 'pre-wrap' }}>
                {t1Result.feedback}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div>
          <div className="card">
            <div className="card-header">
              <div className="card-title">📋 Essay Question</div>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                <select
                  className="sel-input"
                  value={t2Type}
                  onChange={(e) => setT2Type(e.target.value)}
                >
                  <option value="opinion">Opinion</option>
                  <option value="discussion">Discussion</option>
                  <option value="problem">Problem-Solution</option>
                  <option value="advantage">Adv/Disadv</option>
                </select>
                <button
                  className="btn btn-outline btn-sm"
                  disabled={t2Loading}
                  onClick={() => generatePrompt('t2')}
                >
                  🎲 Generate
                </button>
              </div>
            </div>
            <div className="passage" style={{ maxHeight: 110, fontStyle: 'italic' }}>
              {t2Prompt}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">✍️ Your Essay</div>
              <span className="tag tag-red">Min 250 words</span>
            </div>
            <textarea
              className="textarea"
              rows={13}
              placeholder="Write your essay here..."
              value={t2Text}
              onChange={(e) => setT2Text(e.target.value)}
            />
            <div className={`word-count ${t2WordCount >= 250 ? 'ok' : ''}`}>
              {t2WordCount} / 250 words
            </div>
            <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.7rem', flexWrap: 'wrap' }}>
              <button
                className="btn btn-primary"
                disabled={t2Loading}
                onClick={() => evalWriting('t2')}
              >
                🤖 Evaluate
              </button>
              <button
                className="btn btn-outline"
                disabled={t2Loading}
                onClick={() => improveWriting('t2')}
              >
                ✨ Improve
              </button>
              <button
                className="btn btn-outline"
                disabled={t2Loading}
                onClick={() => modelAnswer('t2')}
              >
                🌟 Model Answer
              </button>
            </div>
          </div>

          {t2Loading && (
            <div className="card">
              <div className="loading-state">
                <div className="spin spin-lg"></div>
                <p>AI is processing your request...</p>
              </div>
            </div>
          )}

          {t2Result && !t2Loading && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">📊 Task 2 Feedback</div>
                {t2Result.band && (
                  <span className="tag tag-green">Band {t2Result.band.toFixed(1)}</span>
                )}
              </div>
              <div className="ai-box" style={{ whitespace: 'pre-wrap' }}>
                {t2Result.feedback}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
