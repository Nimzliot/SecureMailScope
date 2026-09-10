'use client';

import { useState, useRef, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import FormattedAiMessage from '@/components/ai/FormattedAiMessage';
import {
  Bot,
  Send,
  Loader2,
  Shield,
  ChevronDown,
  Sparkles,
  HelpCircle,
  Zap,
  BarChart3
} from 'lucide-react';
import { DEMO_ASSESSMENTS } from '@/lib/demo/data';

interface Message {
  id: string;
  role: 'user' | 'ai';
  content: string;
  timestamp: Date;
}

const PRODUCT_PORTFOLIO_QUESTIONS = [
  '📌 Summarize my last scan and list the critical findings',
  '⚠️ Which of my domains has the lowest security score and highest risk?',
  '📈 Give me a comparative summary of all my domain assessment scores',
  '💡 What are the top 3 priority security fixes across all my domains?',
  '🛡️ How can I upgrade my DMARC policy to p=reject safely?'
];

const GENERAL_DOUBT_QUESTIONS = [
  'What is DMARC p=reject policy and how does it protect my domain?',
  'How do I fix the SPF 10 DNS lookup limit error?',
  'What is a DKIM selector and where do I find mine?',
  'How does MTA-STS enforce TLS encryption for incoming emails?',
  'What is the difference between SPF ~all (softfail) and -all (fail)?',
  'What is TLS-RPT and how do I receive TLS failure reports?'
];

function AIAdvisorContent() {
  const searchParams = useSearchParams();
  const paramAssessmentId = searchParams.get('assessmentId');

  const [assessmentId, setAssessmentId] = useState(paramAssessmentId || 'latest');
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [assessments, setAssessments] = useState<Array<{ id: string; domain: string; overall_score: number }>>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const fetchAssessments = useCallback(async () => {
    try {
      const res = await fetch('/api/assessments?limit=20');
      const data = await res.json();
      setAssessments(data.assessments || []);
    } catch {
      setAssessments(DEMO_ASSESSMENTS as typeof assessments);
    }
  }, []);

  useEffect(() => { fetchAssessments(); }, [fetchAssessments]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (question: string) => {
    if (!question.trim() || loading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: question,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assessmentId: assessmentId || 'latest',
          question
        }),
      });

      const data = await res.json();

      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'ai',
        content: res.ok
          ? data.answer
          : `Error: ${data.error || 'AI Assistant is currently unavailable.'}`,
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, aiMessage]);
    } catch {
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'ai',
        content: 'Unable to reach AI Assistant. Please check your connection.',
        timestamp: new Date(),
      }]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const selectedAssessment = assessments.find(a => a.id === assessmentId);
  const activeQuestions = assessmentId === 'general' ? GENERAL_DOUBT_QUESTIONS : PRODUCT_PORTFOLIO_QUESTIONS;

  return (
    <div style={{ maxWidth: '960px', display: 'flex', flexDirection: 'column', height: 'calc(100vh - 6rem)' }}>
      {/* Header */}
      <div style={{ marginBottom: '1.25rem', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
          <div style={{
            width: 38, height: 38,
            background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
            borderRadius: 12,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 4px 12px rgba(124, 58, 237, 0.3)'
          }}>
            <Bot size={20} color="#fff" />
          </div>
          <h1 style={{ fontSize: '22px', fontWeight: 800 }}>Product-Connected AI Security Assistant</h1>
          <span style={{
            padding: '3px 10px',
            background: 'rgba(124,58,237,0.15)',
            border: '1px solid rgba(124,58,237,0.3)',
            borderRadius: '9999px',
            fontSize: '11px',
            fontWeight: 700,
            color: '#a78bfa',
            letterSpacing: '0.04em',
          }}>
            Powered by Gemini
          </span>
        </div>
        <p style={{ fontSize: '13.5px', color: 'var(--text-muted)', marginLeft: '48px' }}>
          Full access to your live assessment portfolio, scan findings, domain posture comparisons, and protocol doubts.
        </p>
      </div>

      {/* Context Selector */}
      <div style={{ marginBottom: '1rem', flexShrink: 0, background: 'rgba(30, 41, 59, 0.4)', padding: '12px 16px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.06)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
          <Shield size={14} color="var(--accent-cyan)" />
          <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Select AI Context
          </span>
        </div>
        <div style={{ position: 'relative' }}>
          <select
            value={assessmentId}
            onChange={(e) => {
              setAssessmentId(e.target.value);
              setMessages([]);
            }}
            className="input-field"
            style={{ paddingRight: '32px', appearance: 'none', cursor: 'pointer', background: 'rgba(15, 23, 42, 0.8)' }}
            id="assessment-selector"
          >
            <option value="latest">⚡ Latest Assessment & Portfolio Context (Recommended)</option>
            <option value="general">💬 General Email Security Doubts (Protocol Mode)</option>
            {assessments.map(a => (
              <option key={a.id} value={a.id}>
                🔍 Domain Assessment: {a.domain} (Score: {a.overall_score}/100)
              </option>
            ))}
          </select>
          <ChevronDown size={14} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
        </div>
        {assessmentId === 'latest' && (
          <div style={{ fontSize: '12px', color: '#38bdf8', marginTop: '6px', fontWeight: 600 }}>
            Context: Active access to your most recent scan + complete assessment portfolio history across all domains.
          </div>
        )}
        {selectedAssessment && assessmentId !== 'latest' && (
          <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '6px' }}>
            Context: Focused on specific findings for <span style={{ color: 'var(--accent-cyan)', fontFamily: 'monospace', fontWeight: 700 }}>{selectedAssessment.domain}</span>
          </div>
        )}
        {assessmentId === 'general' && (
          <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '6px' }}>
            Context: General protocol and record configuration mode.
          </div>
        )}
      </div>

      {/* Chat Container */}
      <div className="card" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Messages Feed */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {messages.length === 0 && (
            <div style={{ textAlign: 'center', padding: '1.5rem 1rem' }}>
              <div style={{
                width: 52, height: 52,
                background: 'rgba(124,58,237,0.12)',
                border: '1px solid rgba(124,58,237,0.25)',
                borderRadius: '50%',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                margin: '0 auto 1rem',
              }}>
                <Sparkles size={24} color="#a78bfa" />
              </div>
              <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '6px' }}>
                Ask your AI Security Assistant
              </h3>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
                Click a popular action below or type your custom question:
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center', maxWidth: '780px', margin: '0 auto' }}>
                {activeQuestions.map(q => (
                  <button
                    key={q}
                    onClick={() => sendMessage(q)}
                    style={{
                      padding: '8px 14px',
                      background: 'rgba(124,58,237,0.08)',
                      border: '1px solid rgba(124,58,237,0.22)',
                      borderRadius: '9999px',
                      fontSize: '12px',
                      color: '#c4b5fd',
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(124,58,237,0.2)';
                      e.currentTarget.style.borderColor = 'rgba(124,58,237,0.4)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'rgba(124,58,237,0.08)';
                      e.currentTarget.style.borderColor = 'rgba(124,58,237,0.22)';
                    }}
                  >
                    <HelpCircle size={13} color="#a78bfa" />
                    <span>{q}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((message, idx) => (
            <div
              key={message.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: message.role === 'user' ? 'flex-end' : 'flex-start',
                animation: 'fadeIn 0.25s ease-out',
              }}
            >
              {message.role === 'ai' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px', marginLeft: '4px' }}>
                  <Bot size={13} color="#a78bfa" />
                  <span style={{ fontSize: '11px', color: '#a78bfa', fontWeight: 600 }}>Gemini AI Security Assistant</span>
                </div>
              )}
              <div className={`chat-bubble chat-bubble-${message.role}`} style={{ maxWidth: '85%', padding: '14px 18px' }}>
                {message.role === 'ai' ? (
                  <FormattedAiMessage content={message.content} isNew={idx === messages.length - 1} />
                ) : (
                  <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.7, fontSize: '13.5px' }}>
                    {message.content}
                  </div>
                )}
                <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '8px', textAlign: 'right' }}>
                  {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            </div>
          ))}

          {loading && (
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              padding: '10px 16px',
              background: 'rgba(30, 41, 59, 0.6)',
              border: '1px solid rgba(6, 182, 212, 0.3)',
              borderRadius: '16px 16px 16px 2px',
              width: 'fit-content',
              boxShadow: '0 4px 15px rgba(6, 182, 212, 0.15)',
            }}>
              <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#06b6d4', animation: 'bounce 1s infinite 0s', boxShadow: '0 0 6px #06b6d4' }} />
                <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#8b5cf6', animation: 'bounce 1s infinite 0.2s', boxShadow: '0 0 6px #8b5cf6' }} />
                <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#3b82f6', animation: 'bounce 1s infinite 0.4s', boxShadow: '0 0 6px #3b82f6' }} />
              </div>
              <span style={{ fontSize: '13px', color: '#38bdf8', fontWeight: 600 }}>
                Gemini AI is analyzing your portfolio & scan results...
              </span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div style={{ padding: '1rem', borderTop: '1px solid var(--border-subtle)', flexShrink: 0 }}>
          <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '10px' }}>
            <input
              type="text"
              className="input-field"
              placeholder="Ask about your last scan, weakest domain, or protocol fix..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
              id="advisor-input"
              style={{ flex: 1, fontSize: '14px' }}
            />
            <button
              type="submit"
              className="btn-primary"
              disabled={!input.trim() || loading}
              id="advisor-send"
              style={{ padding: '10px 20px', flexShrink: 0 }}
            >
              {loading ? <Loader2 size={16} className="animate-spin-slow" /> : <Send size={16} />}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function AIAdvisorPage() {
  return (
    <Suspense fallback={<div style={{ padding: '2rem', color: 'var(--text-muted)' }}>Loading...</div>}>
      <AIAdvisorContent />
    </Suspense>
  );
}
