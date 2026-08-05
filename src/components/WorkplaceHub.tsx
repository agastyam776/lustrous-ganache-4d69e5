import React, { useState } from 'react';
import { askAI, askAIJSON } from '../lib/ai';

interface WorkplaceHubProps {
  apiKey: string;
  onRecordResult: (type: string, band: number | null, notes: string, score100?: number) => void;
}

const INTERVIEW_QUESTIONS = [
  { id: 1, category: 'General HR', q: 'Tell me about yourself and why you are interested in a voice/customer process role?' },
  { id: 2, category: 'Situational', q: 'How would you handle an irate customer who is yelling about a delayed refund?' },
  { id: 3, category: 'Problem Solving', q: 'Describe a challenging situation at school or work and how you resolved it.' },
  { id: 4, category: 'Tech & Process', q: 'How do you explain a complex technical step to a non-technical customer?' },
  { id: 5, category: 'Company Fit', q: 'Why do you want to work night shifts or 24/7 rotational shifts in our BPO center?' },
];

export const WorkplaceHub: React.FC<WorkplaceHubProps> = ({ apiKey, onRecordResult }) => {
  const [activeTab, setActiveTab] = useState<'chat' | 'interview' | 'resume' | 'salary'>('chat');

  // Chat Lab State
  const [chatMessages, setChatMessages] = useState<Array<{ sender: 'customer' | 'agent'; text: string }>>([
    {
      sender: 'customer',
      text: 'Hello! I ordered order #94018 three days ago with overnight express delivery, but tracking shows it is still sitting in the distribution warehouse! I need this delivered today or I want an immediate refund!',
    },
  ]);
  const [agentInput, setAgentInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [chatFeedback, setChatFeedback] = useState<any>(null);

  // Interview Bank State
  const [selectedQuestion, setSelectedQuestion] = useState(INTERVIEW_QUESTIONS[0]);
  const [userInterviewAnswer, setUserInterviewAnswer] = useState('');
  const [interviewBusy, setInterviewBusy] = useState(false);
  const [interviewEval, setInterviewEval] = useState<any>(null);

  // Resume Polisher State
  const [rawBullet, setRawBullet] = useState('');
  const [resumeBusy, setResumeBusy] = useState(false);
  const [polishedBullets, setPolishedBullets] = useState<string[]>([]);

  // Salary Negotiation State
  const [salaryMessages, setSalaryMessages] = useState<Array<{ sender: 'hr' | 'user'; text: string }>>([
    {
      sender: 'hr',
      text: 'Congratulations on passing all rounds! We would like to extend an offer of ₹22,000 per month gross CTC for the Customer Success Specialist position. Does this align with your expectations?',
    },
  ]);
  const [salaryInput, setSalaryInput] = useState('');
  const [salaryBusy, setSalaryBusy] = useState(false);
  const [salaryFeedback, setSalaryFeedback] = useState<string | null>(null);

  // Handle Chat Response Submit
  const handleSendAgentChat = async () => {
    if (!agentInput.trim() || chatBusy) return;
    setChatBusy(true);

    const newHistory = [...chatMessages, { sender: 'agent' as const, text: agentInput }];
    setChatMessages(newHistory);
    const textToEvaluate = agentInput;
    setAgentInput('');

    try {
      const evalPrompt = `You are a BPO Quality Assurance (QA) Manager evaluating an agent's chat response to a customer.
Customer Message: "${chatMessages[0].text}"
Agent Response: "${textToEvaluate}"

Return JSON:
{
  "score": 85,
  "empathy": "High/Medium/Low",
  "clarity": "High/Medium/Low",
  "grammarErrors": ["error 1"],
  "improvedResponse": "Rewritten professional agent response...",
  "feedback": "Concise 2-sentence QA evaluation..."
}`;

      const res = await askAIJSON<any>([{ role: 'user', content: evalPrompt }], apiKey);
      setChatFeedback(res);

      const score = res.score ?? 80;
      onRecordResult('Chat Process Writing', null, `Chat QA Score: ${score}%`, score);
    } catch (e: any) {
      alert('Error evaluating response: ' + e.message);
    } finally {
      setChatBusy(false);
    }
  };

  // Handle Interview Answer
  const handleEvaluateInterview = async () => {
    if (!userInterviewAnswer.trim() || interviewBusy) return;
    setInterviewBusy(true);

    try {
      const prompt = `Evaluate this HR/BPO interview answer.
Question: "${selectedQuestion.q}"
Candidate Answer: "${userInterviewAnswer}"

Return JSON:
{
  "score": 82,
  "confidenceScore": 85,
  "vocabularyScore": 80,
  "strengths": ["Strength 1", "Strength 2"],
  "improvements": ["Improvement 1"],
  "band8Answer": "An exemplary Band 8 / High BPO Hire response..."
}`;

      const evalData = await askAIJSON<any>([{ role: 'user', content: prompt }], apiKey);
      setInterviewEval(evalData);

      const score = evalData.score ?? 80;
      onRecordResult('Interview Answer', null, `Q: ${selectedQuestion.q.slice(0, 30)}... Score: ${score}%`, score);
    } catch (e: any) {
      alert('Error evaluating answer: ' + e.message);
    } finally {
      setInterviewBusy(false);
    }
  };

  // Handle Resume Polish
  const handlePolishResume = async () => {
    if (!rawBullet.trim() || resumeBusy) return;
    setResumeBusy(true);

    try {
      const prompt = `Rewrite this resume bullet point into 3 high-impact, professional versions using strong action verbs for BPO/Corporate roles.
Original: "${rawBullet}"

Return JSON:
{
  "options": [
    "Spearheaded daily customer query resolutions maintaining a 98% satisfaction rating across 50+ calls.",
    "Efficiently diagnosed complex account billing issues, reducing average handle time by 15%.",
    "Communicated cross-functionally with tier-2 technical teams to deliver seamless service support."
  ]
}`;

      const res = await askAIJSON<{ options: string[] }>([{ role: 'user', content: prompt }], apiKey);
      setPolishedBullets(res.options || []);
    } catch (e: any) {
      alert('Error polishing resume bullet: ' + e.message);
    } finally {
      setResumeBusy(false);
    }
  };

  // Handle Salary Negotiation
  const handleSalarySubmit = async () => {
    if (!salaryInput.trim() || salaryBusy) return;
    setSalaryBusy(true);

    const updated = [...salaryMessages, { sender: 'user' as const, text: salaryInput }];
    setSalaryMessages(updated);
    const userText = salaryInput;
    setSalaryInput('');

    try {
      const prompt = `You are an HR Manager negotiating salary for a customer support / voice specialist position.
Candidate said: "${userText}"

Give a polite 2-sentence HR reply AND provide feedback on candidate's negotiation tone and tactics.
Return JSON:
{
  "hrReply": "Thank you for sharing your perspective...",
  "tacticsFeedback": "Professional tone with strong value proposition. Score: 88%"
}`;

      const res = await askAIJSON<{ hrReply: string; tacticsFeedback: string }>(
        [{ role: 'user', content: prompt }],
        apiKey
      );

      setSalaryMessages([...updated, { sender: 'hr', text: res.hrReply }]);
      setSalaryFeedback(res.tacticsFeedback);
      onRecordResult('Salary Roleplay', null, 'Salary negotiation practice', 85);
    } catch (e: any) {
      alert('Error in roleplay: ' + e.message);
    } finally {
      setSalaryBusy(false);
    }
  };

  return (
    <div className="page active">
      <div className="page-header">
        <div>
          <h1 className="page-title">💼 Job &amp; Workplace Readiness Hub</h1>
          <p className="page-desc">
            Practice written chat customer service, HR interview questions, salary negotiations, and polish your resume bullets for voice &amp; non-voice BPO roles.
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        <button
          className={`btn ${activeTab === 'chat' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('chat')}
        >
          💬 Email / Chat Process Lab
        </button>
        <button
          className={`btn ${activeTab === 'interview' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('interview')}
        >
          🎯 Interview Question Bank
        </button>
        <button
          className={`btn ${activeTab === 'resume' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('resume')}
        >
          📄 Resume Bullet Polisher
        </button>
        <button
          className={`btn ${activeTab === 'salary' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('salary')}
        >
          🤝 Offer Negotiation Roleplay
        </button>
      </div>

      {activeTab === 'chat' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">💬 Live Customer Chat Simulation</div>
          </div>
          <p style={{ color: 'var(--muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
            Simulate a BPO chat-process ticket. Type a professional, empathetic, and grammatically precise agent response.
          </p>

          <div
            style={{
              backgroundColor: 'var(--ink-2)',
              padding: '1rem',
              borderRadius: '0.5rem',
              maxHeight: '300px',
              overflowY: 'auto',
              marginBottom: '1rem',
              border: '1px solid var(--panel-hover)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem',
            }}
          >
            {chatMessages.map((msg, idx) => (
              <div
                key={idx}
                style={{
                  alignSelf: msg.sender === 'customer' ? 'flex-start' : 'flex-end',
                  backgroundColor: msg.sender === 'customer' ? 'var(--panel-hover)' : 'var(--voice-dim)',
                  color: 'var(--paper)',
                  padding: '0.75rem 1rem',
                  borderRadius: '0.5rem',
                  maxWidth: '80%',
                  fontSize: '0.85rem',
                  border: `1px solid ${msg.sender === 'customer' ? 'var(--line)' : 'var(--signal)'}`,
                }}
              >
                <div style={{ fontSize: '0.7rem', color: msg.sender === 'customer' ? 'var(--muted)' : 'var(--voice-light)', marginBottom: '0.2rem', fontWeight: 700 }}>
                  {msg.sender === 'customer' ? '👤 Customer' : '🎧 Support Agent (You)'}
                </div>
                {msg.text}
              </div>
            ))}
          </div>

          <div style={{ marginBottom: '1rem' }}>
            <textarea
              className="input-field"
              rows={3}
              placeholder="Type your professional customer service chat response..."
              value={agentInput}
              onChange={(e) => setAgentInput(e.target.value)}
              disabled={chatBusy}
            />
            <button
              className="btn btn-primary"
              style={{ marginTop: '0.5rem' }}
              onClick={handleSendAgentChat}
              disabled={chatBusy || !agentInput.trim()}
            >
              {chatBusy ? 'Evaluating QA Score...' : 'Send Agent Response'}
            </button>
          </div>

          {chatFeedback && (
            <div
              style={{
                backgroundColor: 'rgba(6, 78, 59, 0.2)',
                border: '1px solid var(--success-dim)',
                borderRadius: '0.5rem',
                padding: '1rem',
                color: '#ecfdf5',
              }}
            >
              <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--success)', marginBottom: '0.5rem' }}>
                QA Rating: {chatFeedback.score}% (Empathy: {chatFeedback.empathy}, Clarity: {chatFeedback.clarity})
              </div>
              <p style={{ fontSize: '0.85rem', marginBottom: '0.5rem' }}>
                <strong>QA Feedback:</strong> {chatFeedback.feedback}
              </p>
              {chatFeedback.improvedResponse && (
                <div style={{ backgroundColor: 'var(--ink-2)', padding: '0.75rem', borderRadius: '0.375rem', borderLeft: '3px solid var(--success)', fontSize: '0.85rem' }}>
                  <strong>Ideal BPO Benchmark Response:</strong>
                  <div style={{ fontStyle: 'italic', marginTop: '0.2rem', color: 'var(--success-light)' }}>"{chatFeedback.improvedResponse}"</div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === 'interview' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">🎯 BPO &amp; Corporate Interview Bank</div>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', overflowX: 'auto', paddingBottom: '0.5rem' }}>
            {INTERVIEW_QUESTIONS.map((q) => (
              <button
                key={q.id}
                className={`btn ${selectedQuestion.id === q.id ? 'btn-primary' : 'btn-outline'}`}
                style={{ fontSize: '0.75rem', whiteSpace: 'nowrap' }}
                onClick={() => {
                  setSelectedQuestion(q);
                  setUserInterviewAnswer('');
                  setInterviewEval(null);
                }}
              >
                {q.category}: Q{q.id}
              </button>
            ))}
          </div>

          <div style={{ backgroundColor: 'var(--ink-2)', padding: '1rem', borderRadius: '0.5rem', border: '1px solid var(--panel-hover)', marginBottom: '1rem' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--signal)', fontWeight: 700, textTransform: 'uppercase' }}>
              [{selectedQuestion.category}]
            </div>
            <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--paper)', marginTop: '0.25rem' }}>
              "{selectedQuestion.q}"
            </div>
          </div>

          <textarea
            className="input-field"
            rows={4}
            placeholder="Type your interview response..."
            value={userInterviewAnswer}
            onChange={(e) => setUserInterviewAnswer(e.target.value)}
            disabled={interviewBusy}
          />

          <button
            className="btn btn-primary"
            style={{ marginTop: '0.75rem' }}
            onClick={handleEvaluateInterview}
            disabled={interviewBusy || !userInterviewAnswer.trim()}
          >
            {interviewBusy ? 'Analyzing Interview Content...' : 'Evaluate Answer'}
          </button>

          {interviewEval && (
            <div
              style={{
                marginTop: '1rem',
                backgroundColor: 'var(--ink-2)',
                border: '1px solid var(--signal)',
                borderRadius: '0.5rem',
                padding: '1rem',
              }}
            >
              <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--signal)', marginBottom: '0.5rem' }}>
                Interview Overall Rating: {interviewEval.score}% (Confidence: {interviewEval.confidenceScore}%, Vocab: {interviewEval.vocabularyScore}%)
              </div>

              {interviewEval.strengths && (
                <div style={{ fontSize: '0.85rem', color: 'var(--success)', marginBottom: '0.5rem' }}>
                  <strong>Key Strengths:</strong> {interviewEval.strengths.join(', ')}
                </div>
              )}

              {interviewEval.improvements && (
                <div style={{ fontSize: '0.85rem', color: 'var(--danger)', marginBottom: '0.75rem' }}>
                  <strong>Areas for Improvement:</strong> {interviewEval.improvements.join(', ')}
                </div>
              )}

              {interviewEval.band8Answer && (
                <div style={{ backgroundColor: 'var(--panel-hover)', padding: '0.75rem', borderRadius: '0.375rem', borderLeft: '3px solid var(--signal)', fontSize: '0.85rem', color: 'var(--paper-dim)' }}>
                  <strong>Top Candidate Model Answer:</strong>
                  <div style={{ marginTop: '0.25rem', fontStyle: 'italic', color: 'var(--voice-light)' }}>"{interviewEval.band8Answer}"</div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === 'resume' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">📄 Resume Bullet Point Polisher</div>
          </div>
          <p style={{ color: 'var(--muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
            Transform simple resume points into compelling, action-oriented corporate achievements.
          </p>

          <input
            type="text"
            className="input-field"
            placeholder="e.g., Handled customer calls and answered questions about billing..."
            value={rawBullet}
            onChange={(e) => setRawBullet(e.target.value)}
          />

          <button
            className="btn btn-primary"
            style={{ marginTop: '0.75rem' }}
            onClick={handlePolishResume}
            disabled={resumeBusy || !rawBullet.trim()}
          >
            {resumeBusy ? 'Generating Action Verbs...' : 'Polish Bullet Point'}
          </button>

          {polishedBullets.length > 0 && (
            <div style={{ marginTop: '1rem' }}>
              <div style={{ fontWeight: 700, color: 'var(--paper)', marginBottom: '0.5rem', fontSize: '0.9rem' }}>
                ✨ 3 Polished Action-Oriented Alternatives:
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {polishedBullets.map((bullet, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '0.75rem',
                      backgroundColor: 'var(--ink-2)',
                      borderRadius: '0.375rem',
                      border: '1px solid var(--panel-hover)',
                      fontSize: '0.85rem',
                      color: 'var(--signal)',
                    }}
                  >
                    • {bullet}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'salary' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">🤝 Salary &amp; Offer Discussion Roleplay</div>
          </div>

          <div
            style={{
              backgroundColor: 'var(--ink-2)',
              padding: '1rem',
              borderRadius: '0.5rem',
              maxHeight: '300px',
              overflowY: 'auto',
              marginBottom: '1rem',
              border: '1px solid var(--panel-hover)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem',
            }}
          >
            {salaryMessages.map((msg, idx) => (
              <div
                key={idx}
                style={{
                  alignSelf: msg.sender === 'hr' ? 'flex-start' : 'flex-end',
                  backgroundColor: msg.sender === 'hr' ? 'var(--panel-hover)' : 'var(--voice-dim)',
                  color: 'var(--paper)',
                  padding: '0.75rem 1rem',
                  borderRadius: '0.5rem',
                  maxWidth: '80%',
                  fontSize: '0.85rem',
                  border: `1px solid ${msg.sender === 'hr' ? 'var(--line)' : 'var(--signal)'}`,
                }}
              >
                <div style={{ fontSize: '0.7rem', color: msg.sender === 'hr' ? 'var(--muted)' : 'var(--voice-light)', marginBottom: '0.2rem', fontWeight: 700 }}>
                  {msg.sender === 'hr' ? '🏢 HR Manager' : '👤 Candidate (You)'}
                </div>
                {msg.text}
              </div>
            ))}
          </div>

          <textarea
            className="input-field"
            rows={2}
            placeholder="Type your response to HR (e.g., Thank you for the offer! Based on my B2 certification and experience...)"
            value={salaryInput}
            onChange={(e) => setSalaryInput(e.target.value)}
            disabled={salaryBusy}
          />

          <button
            className="btn btn-primary"
            style={{ marginTop: '0.5rem' }}
            onClick={handleSalarySubmit}
            disabled={salaryBusy || !salaryInput.trim()}
          >
            {salaryBusy ? 'HR is reviewing proposal...' : 'Send Response'}
          </button>

          {salaryFeedback && (
            <div style={{ marginTop: '0.8rem', padding: '0.75rem', backgroundColor: 'rgba(45, 216, 196, 0.15)', border: '1px solid var(--signal)', borderRadius: '0.375rem', color: 'var(--voice-light)', fontSize: '0.85rem' }}>
              💡 <strong>Negotiation Feedback:</strong> {salaryFeedback}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
