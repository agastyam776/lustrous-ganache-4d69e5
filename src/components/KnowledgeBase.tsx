import React, { useState, useEffect } from 'react';
import { KBDocument } from '../types';
import { askAI } from '../lib/ai';
import { auth, syncKBDocToFirestore, loadKBDocsFromFirestore } from '../lib/firebase';
import { onAuthStateChanged, User } from 'firebase/auth';

interface KnowledgeBaseProps {
  apiKey?: string;
  onRecordResult?: (type: string, score100: number, notes?: string) => void;
}

const DEFAULT_KB_DOCS: KBDocument[] = [
  {
    id: 'kb_default_1',
    title: 'BPO Customer Service Escalation Protocol.txt',
    category: 'Workplace Protocols',
    content: `BPO Customer Service Standard Operating Procedure (SOP):
1. De-escalation Technique: Always acknowledge customer frustration using empathy phrases ("I understand how inconvenient this is for you").
2. Verification Step: Verify customer account ID, registered email, and billing address before modifying any account settings.
3. Escalation Rules: If a customer requests a supervisor 3 times or threatens legal action, initiate Tier 2 Transfer.
4. Call Wrap-Up: Summarize agreed action items, provide ticket number, and ask "Is there anything else I can assist you with today?"
5. Key Metrics: Target First Call Resolution (FCR) > 85%, Average Handle Time (AHT) < 320 seconds, CSAT score > 90%.`,
    fileType: 'txt',
    createdAt: new Date().toISOString(),
    size: 680,
  },
  {
    id: 'kb_default_2',
    title: 'IELTS Band 8 Speaking Idioms & Collocations.txt',
    category: 'IELTS Vocabulary',
    content: `High-scoring IELTS Idioms & Advanced Phrases:
- "At the drop of a hat": Doing something instantly without hesitation. Example: "I would move abroad at the drop of a hat if given the chance."
- "A double-edged sword": Something with both positive and negative consequences.
- "In the heat of the moment": Saying or doing something impulsively due to strong emotion.
- "Over the moon": Extremely pleased or ecstatic.
- "Hit the nail on the head": Describe exactly what is causing a situation or problem.
Collocations for Academic Task:
- "Profound impact", "Pivotal role", "Stark contrast", "Exponential growth", "Substantial increase".`,
    fileType: 'txt',
    createdAt: new Date().toISOString(),
    size: 740,
  },
];

export const KnowledgeBase: React.FC<KnowledgeBaseProps> = ({ apiKey, onRecordResult }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(auth.currentUser);
  const [docs, setDocs] = useState<KBDocument[]>(() => {
    try {
      const saved = localStorage.getItem('speakify_kb_docs');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_KB_DOCS;
  });

  // State for adding new document
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Study Notes');
  const [newContent, setNewContent] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  // Chat/Q&A grounded on Knowledge Base
  const [queryText, setQueryText] = useState('');
  const [selectedDocId, setSelectedDocId] = useState<string>('all');
  const [chatHistory, setChatHistory] = useState<Array<{ role: 'user' | 'assistant'; text: string; thinking?: boolean }>>([]);
  const [isAsking, setIsAsking] = useState(false);

  // Quiz / Question Generator grounded on KB
  const [generatedQuestions, setGeneratedQuestions] = useState<Array<{ q: string; options: string[]; answer: string; explain: string }>>([]);
  const [userAnswers, setUserAnswers] = useState<Record<number, string>>({});
  const [quizScore, setQuizScore] = useState<number | null>(null);
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setCurrentUser(u);
      if (u) {
        const cloudDocs = await loadKBDocsFromFirestore(u.uid);
        if (cloudDocs.length > 0) {
          setDocs(cloudDocs);
          try {
            localStorage.setItem('speakify_kb_docs', JSON.stringify(cloudDocs));
          } catch {}
        }
      }
    });
    return () => unsub();
  }, []);

  const saveDocsLocallyAndCloud = async (updatedDocs: KBDocument[]) => {
    setDocs(updatedDocs);
    try {
      localStorage.setItem('speakify_kb_docs', JSON.stringify(updatedDocs));
    } catch {}
    if (currentUser) {
      for (const d of updatedDocs) {
        await syncKBDocToFirestore(currentUser.uid, d);
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    const reader = new FileReader();
    setIsUploading(true);

    reader.onload = async (event) => {
      const textContent = (event.target?.result as string) || '';
      const newDoc: KBDocument = {
        id: 'kb_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
        title: file.name,
        category: newCategory,
        content: textContent,
        fileType: file.name.split('.').pop() || 'txt',
        createdAt: new Date().toISOString(),
        size: file.size,
      };

      const updated = [newDoc, ...docs];
      await saveDocsLocallyAndCloud(updated);
      setIsUploading(false);
      setNewTitle('');
      setNewContent('');
      alert(`✅ File "${file.name}" successfully indexed into your AI Knowledge Base!`);
    };

    reader.readAsText(file);
  };

  const handleManualAddDoc = async () => {
    if (!newTitle.trim() || !newContent.trim()) {
      alert('Please provide a document title and content.');
      return;
    }
    setIsUploading(true);
    const newDoc: KBDocument = {
      id: 'kb_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      title: newTitle.trim(),
      category: newCategory,
      content: newContent.trim(),
      fileType: 'txt',
      createdAt: new Date().toISOString(),
      size: newContent.length,
    };

    const updated = [newDoc, ...docs];
    await saveDocsLocallyAndCloud(updated);
    setIsUploading(false);
    setNewTitle('');
    setNewContent('');
    alert(`✅ Document "${newDoc.title}" added to Knowledge Base!`);
  };

  const handleDeleteDoc = async (id: string) => {
    if (!confirm('Are you sure you want to remove this document from your Knowledge Base?')) return;
    const updated = docs.filter((d) => d.id !== id);
    await saveDocsLocallyAndCloud(updated);
  };

  // AI Q&A Grounded on KB
  const handleAskKB = async () => {
    if (!queryText.trim() || isAsking) return;
    const userQuery = queryText.trim();
    setQueryText('');
    setIsAsking(true);

    setChatHistory((prev) => [...prev, { role: 'user', text: userQuery }]);

    // Context preparation
    let contextDocs = docs;
    if (selectedDocId !== 'all') {
      contextDocs = docs.filter((d) => d.id === selectedDocId);
    }

    const kbTextContext = contextDocs
      .map((d, idx) => `--- DOCUMENT ${idx + 1}: ${d.title} [Category: ${d.category}] ---\n${d.content}`)
      .join('\n\n');

    const prompt = `You are an AI Tutor & Knowledge Base Assistant powered by Gemini 3.1 Pro High Thinking.
Use the following Knowledge Base documents provided by the user to answer their question accurately, thoughtfully, and clearly.

=== KNOWLEDGE BASE CONTEXT ===
${kbTextContext}
=== END CONTEXT ===

USER QUESTION: ${userQuery}

Instructions:
- Base your answers primarily on the Knowledge Base documents above.
- If the question asks for summaries, explanations, quiz questions, or practical application, answer comprehensively.
- Keep formatting clean with bullet points and clear bold headings.`;

    try {
      const response = await askAI([{ role: 'user', content: prompt }], apiKey, {
        model: 'gemini-3.1-pro-preview',
        useThinking: true,
        thinkingLevel: 'HIGH',
      });

      setChatHistory((prev) => [...prev, { role: 'assistant', text: response || 'I parsed your Knowledge Base, but could not generate a response.' }]);
    } catch (err: any) {
      setChatHistory((prev) => [
        ...prev,
        { role: 'assistant', text: `⚠️ Error consulting Knowledge Base: ${err?.message || 'Connection issue'}` },
      ]);
    } finally {
      setIsAsking(false);
    }
  };

  // Generate Questions Grounded on KB
  const handleGenerateQuizFromKB = async () => {
    if (docs.length === 0) {
      alert('Please upload or add at least one document to your Knowledge Base first.');
      return;
    }
    setIsGeneratingQuiz(true);
    setQuizScore(null);
    setUserAnswers({});

    let contextDocs = docs;
    if (selectedDocId !== 'all') {
      contextDocs = docs.filter((d) => d.id === selectedDocId);
    }

    const kbTextContext = contextDocs
      .map((d, idx) => `[Doc ${idx + 1}: ${d.title}]\n${d.content}`)
      .join('\n\n');

    const prompt = `Generate a 4-question Multiple Choice Quiz based strictly on the provided Knowledge Base documents.

=== KNOWLEDGE BASE CONTENT ===
${kbTextContext}
=== END CONTENT ===

Return ONLY a valid JSON array of 4 question objects in this exact structure without markdown backticks or commentary:
[
  {
    "q": "Question string based on the document?",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "answer": "Option A",
    "explain": "Brief explanation referencing the document."
  }
]`;

    try {
      const response = await askAI([{ role: 'user', content: prompt }], apiKey, {
        model: 'gemini-3.5-flash',
        jsonResponse: true,
      });

      const cleaned = (response || '').replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed) && parsed.length > 0) {
        setGeneratedQuestions(parsed);
      } else {
        throw new Error('Invalid quiz format received');
      }
    } catch (err) {
      alert('Failed to generate quiz from Knowledge Base. Please ensure your documents contain sufficient text.');
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  const handleSelectQuizAnswer = (qIdx: number, opt: string) => {
    setUserAnswers((prev) => ({ ...prev, [qIdx]: opt }));
  };

  const handleSubmitQuiz = () => {
    let correct = 0;
    generatedQuestions.forEach((q, idx) => {
      if (userAnswers[idx] === q.answer) correct++;
    });
    const scorePct = Math.round((correct / generatedQuestions.length) * 100);
    setQuizScore(scorePct);

    if (onRecordResult) {
      onRecordResult('Knowledge Base Quiz', scorePct, `Scored ${correct}/${generatedQuestions.length} on custom study material`);
    }
  };

  return (
    <div className="page active" style={{ maxWidth: '1200px', margin: '0 auto', padding: '1rem' }}>
      {/* Header Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, var(--panel) 0%, rgba(45, 216, 196, 0.15) 50%, var(--panel) 100%)',
          border: '1px solid rgba(45, 216, 196, 0.35)',
          borderRadius: '16px',
          padding: '1.75rem',
          marginBottom: '1.5rem',
          position: 'relative',
          overflow: 'hidden',
          boxShadow: '0 10px 30px -10px rgba(79, 70, 229, 0.3)',
        }}
      >
        <div style={{ position: 'relative', zIndex: 2 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(45, 216, 196, 0.18)', border: '1px solid rgba(45, 216, 196, 0.4)', padding: '0.25rem 0.75rem', borderRadius: '20px', fontSize: '0.8rem', color: 'var(--voice-light)', fontWeight: 600, marginBottom: '0.75rem' }}>
            <span>⚡ Powered by Gemini 3.1 Pro High Thinking</span>
          </div>
          <h1 style={{ margin: 0, fontSize: '1.8rem', fontWeight: 800, background: 'linear-gradient(90deg, #ffffff 0%, var(--voice-light) 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            📚 AI Custom Knowledge Base & Document Intelligence
          </h1>
          <p style={{ margin: '0.5rem 0 0 0', color: 'var(--paper-dim)', fontSize: '0.95rem', maxWidth: '750px', lineHeight: 1.5 }}>
            Upload your custom study material, BPO protocols, IELTS vocabulary lists, or job descriptions. Gemini indexes your files to answer deep questions, summarize key rules, and generate personalized interactive quizzes!
          </p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.5rem' }}>
        {/* Left Column: Upload & Indexed Documents */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Upload Card */}
          <div className="card" style={{ backgroundColor: 'var(--panel-hover)', borderColor: 'var(--line)' }}>
            <div className="card-header" style={{ marginBottom: '1rem' }}>
              <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--paper)' }}>
                <span>📥 Upload Document or Paste Content</span>
              </div>
            </div>

            {/* File dropzone / button */}
            <div
              style={{
                border: '2px dashed var(--faint)',
                borderRadius: '12px',
                padding: '1.25rem',
                textAlign: 'center',
                backgroundColor: 'var(--panel)',
                marginBottom: '1rem',
                cursor: 'pointer',
                transition: 'border-color 0.2s ease',
              }}
              onClick={() => document.getElementById('kb-file-input')?.click()}
            >
              <input
                id="kb-file-input"
                type="file"
                accept=".txt,.md,.json,.csv,.doc,.docx,.pdf"
                style={{ display: 'none' }}
                onChange={handleFileUpload}
              />
              <div style={{ fontSize: '2rem', marginBottom: '0.25rem' }}>📄</div>
              <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--paper)' }}>
                Click to select or drop a file (.txt, .md, .csv, .json, .docx)
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: '0.25rem' }}>
                Your material is automatically indexed for Gemini Q&amp;A
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0.75rem 0', color: 'var(--subtle)', fontSize: '0.8rem' }}>
              <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--line)' }}></div>
              <span>OR PASTE TEXT MANUALLY</span>
              <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--line)' }}></div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <input
                type="text"
                className="sel-input"
                placeholder="Document Title (e.g. Flight Customer SOP.txt)"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                style={{ width: '100%' }}
              />

              <select
                className="sel-input"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                style={{ width: '100%' }}
              >
                <option value="Workplace Protocols">Workplace Protocols &amp; SOPs</option>
                <option value="IELTS Vocabulary">IELTS Vocabulary &amp; Notes</option>
                <option value="Interview Material">Interview Prep &amp; Resume</option>
                <option value="Study Notes">General Study Notes</option>
              </select>

              <textarea
                className="sel-input"
                rows={4}
                placeholder="Paste protocol steps, vocabulary list, or notes here..."
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                style={{ width: '100%', resize: 'vertical' }}
              />

              <button
                className="btn btn-primary"
                onClick={handleManualAddDoc}
                disabled={isUploading}
                style={{ width: '100%', marginTop: '0.25rem' }}
              >
                {isUploading ? '⏳ Indexing Document...' : '➕ Save & Index Document'}
              </button>
            </div>
          </div>

          {/* Stored Documents List */}
          <div className="card" style={{ backgroundColor: 'var(--panel-hover)', borderColor: 'var(--line)' }}>
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="card-title" style={{ color: 'var(--paper)', fontSize: '1.05rem' }}>
                📂 Indexed Knowledge Base ({docs.length})
              </div>
              {currentUser && (
                <span style={{ fontSize: '0.75rem', color: 'var(--success)', fontWeight: 600 }}>
                  ☁️ Firestore Synced
                </span>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.75rem', maxHeight: '380px', overflowY: 'auto' }}>
              {docs.length === 0 ? (
                <div style={{ fontSize: '0.85rem', color: 'var(--muted)', textAlign: 'center', padding: '1rem' }}>
                  No documents in Knowledge Base yet. Upload or add text above!
                </div>
              ) : (
                docs.map((docItem) => (
                  <div
                    key={docItem.id}
                    style={{
                      backgroundColor: 'var(--panel)',
                      border: '1px solid var(--line)',
                      borderRadius: '10px',
                      padding: '0.85rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.4rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div style={{ fontWeight: 700, color: 'var(--paper)', fontSize: '0.9rem', wordBreak: 'break-word' }}>
                        📄 {docItem.title}
                      </div>
                      <button
                        onClick={() => handleDeleteDoc(docItem.id)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--danger)',
                          cursor: 'pointer',
                          fontSize: '0.8rem',
                          padding: '0 0.25rem',
                        }}
                        title="Delete Document"
                      >
                        🗑️
                      </button>
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '0.75rem' }}>
                      <span style={{ backgroundColor: 'rgba(45, 216, 196, 0.18)', color: 'var(--voice-light)', padding: '0.15rem 0.5rem', borderRadius: '4px', fontWeight: 600 }}>
                        {docItem.category}
                      </span>
                      <span style={{ color: 'var(--subtle)' }}>
                        {Math.round(docItem.size / 1024 * 10) / 10 || 1} KB
                      </span>
                    </div>

                    <div
                      style={{
                        fontSize: '0.8rem',
                        color: 'var(--muted)',
                        backgroundColor: 'var(--panel-hover)',
                        padding: '0.5rem',
                        borderRadius: '6px',
                        marginTop: '0.25rem',
                        maxHeight: '60px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        fontFamily: 'monospace',
                      }}
                    >
                      {docItem.content}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Column: AI Interactive Grounded Q&A & Quiz Generator */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Grounded Q&A Assistant */}
          <div className="card" style={{ backgroundColor: 'var(--panel-hover)', borderColor: 'rgba(45, 216, 196, 0.35)', minHeight: '420px', display: 'flex', flexDirection: 'column' }}>
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div className="card-title" style={{ color: 'var(--paper)' }}>
                💬 Grounded AI Q&amp;A Chat
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Filter:</span>
                <select
                  className="sel-input"
                  value={selectedDocId}
                  onChange={(e) => setSelectedDocId(e.target.value)}
                  style={{ fontSize: '0.8rem', padding: '0.25rem 0.5rem' }}
                >
                  <option value="all">Entire Knowledge Base ({docs.length} docs)</option>
                  {docs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Chat Output Area */}
            <div
              style={{
                flex: 1,
                backgroundColor: 'var(--panel)',
                borderRadius: '10px',
                border: '1px solid var(--line)',
                padding: '1rem',
                margin: '1rem 0',
                maxHeight: '360px',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.85rem',
              }}
            >
              {chatHistory.length === 0 ? (
                <div style={{ textAlign: 'center', color: 'var(--subtle)', fontSize: '0.88rem', margin: 'auto 0', padding: '1.5rem' }}>
                  <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🤖</div>
                  Ask any question about your indexed files!<br />
                  <span style={{ fontSize: '0.78rem', color: 'var(--faint)' }}>
                    Try: "Summarize the key escalation steps", "List all vocabulary words with definitions", or "What CSAT score is required?"
                  </span>
                </div>
              ) : (
                chatHistory.map((msg, idx) => (
                  <div
                    key={idx}
                    style={{
                      alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                      maxWidth: '88%',
                      backgroundColor: msg.role === 'user' ? 'var(--voice-dim)' : 'var(--panel-hover)',
                      color: '#ffffff',
                      border: msg.role === 'user' ? 'none' : '1px solid rgba(45, 216, 196, 0.35)',
                      borderRadius: '12px',
                      padding: '0.75rem 1rem',
                      fontSize: '0.88rem',
                      lineHeight: 1.5,
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    <div style={{ fontSize: '0.7rem', opacity: 0.8, marginBottom: '0.25rem', fontWeight: 700 }}>
                      {msg.role === 'user' ? 'You' : 'Gemini 3.1 Pro Knowledge Assistant'}
                    </div>
                    {msg.text}
                  </div>
                ))
              )}
              {isAsking && (
                <div style={{ alignSelf: 'flex-start', color: 'var(--voice-light)', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span className="spinner">⏳</span> Gemini High Thinking Mode is searching and reasoning over your Knowledge Base...
                </div>
              )}
            </div>

            {/* Input & Action */}
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                className="sel-input"
                placeholder="Ask anything about your Knowledge Base documents..."
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAskKB()}
                disabled={isAsking}
                style={{ flex: 1 }}
              />
              <button className="btn btn-primary" onClick={handleAskKB} disabled={isAsking}>
                Ask AI →
              </button>
            </div>
          </div>

          {/* AI Quiz & Scenario Generator Grounded on KB */}
          <div className="card" style={{ backgroundColor: 'var(--panel-hover)', borderColor: 'var(--success-dim)' }}>
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="card-title" style={{ color: 'var(--paper)' }}>
                🎯 AI Practice Quiz Generator (From KB)
              </div>
              <button
                className="btn btn-primary btn-sm"
                onClick={handleGenerateQuizFromKB}
                disabled={isGeneratingQuiz}
                style={{ backgroundColor: 'var(--success-dim)', borderColor: 'var(--success)' }}
              >
                {isGeneratingQuiz ? '⏳ Generating...' : '✨ Generate Dynamic Quiz'}
              </button>
            </div>

            {generatedQuestions.length > 0 && (
              <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {generatedQuestions.map((qObj, qIdx) => (
                  <div
                    key={qIdx}
                    style={{
                      backgroundColor: 'var(--panel)',
                      padding: '1rem',
                      borderRadius: '10px',
                      border: '1px solid var(--line)',
                    }}
                  >
                    <div style={{ fontWeight: 700, color: 'var(--paper)', fontSize: '0.9rem', marginBottom: '0.6rem' }}>
                      Q{qIdx + 1}: {qObj.q}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.4rem' }}>
                      {qObj.options.map((opt, oIdx) => {
                        const isSelected = userAnswers[qIdx] === opt;
                        const isCorrect = quizScore != null && opt === qObj.answer;
                        const isWrong = quizScore != null && isSelected && opt !== qObj.answer;

                        return (
                          <button
                            key={oIdx}
                            onClick={() => quizScore == null && handleSelectQuizAnswer(qIdx, opt)}
                            style={{
                              textAlign: 'left',
                              padding: '0.6rem 0.85rem',
                              borderRadius: '6px',
                              fontSize: '0.85rem',
                              cursor: quizScore != null ? 'default' : 'pointer',
                              backgroundColor: isCorrect
                                ? '#065f46'
                                : isWrong
                                ? '#991b1b'
                                : isSelected
                                ? 'var(--voice-dim)'
                                : 'var(--panel-hover)',
                              color: '#ffffff',
                              border: `1px solid ${isSelected ? 'var(--signal)' : 'var(--line)'}`,
                            }}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>

                    {quizScore != null && (
                      <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginTop: '0.5rem', fontStyle: 'italic' }}>
                        💡 {qObj.explain}
                      </div>
                    )}
                  </div>
                ))}

                {quizScore == null ? (
                  <button
                    className="btn btn-primary"
                    onClick={handleSubmitQuiz}
                    disabled={Object.keys(userAnswers).length < generatedQuestions.length}
                    style={{ width: '100%', marginTop: '0.5rem' }}
                  >
                    Submit Quiz &amp; Grade Answers
                  </button>
                ) : (
                  <div
                    style={{
                      padding: '1rem',
                      borderRadius: '10px',
                      backgroundColor: quizScore >= 75 ? '#065f46' : '#92400e',
                      color: '#ffffff',
                      textAlign: 'center',
                      fontWeight: 700,
                    }}
                  >
                    🎉 Quiz Completed! Score: {quizScore}%
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
