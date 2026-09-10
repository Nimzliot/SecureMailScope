'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import FormattedAiMessage from './FormattedAiMessage';
import {
  X,
  Send,
  Loader2,
  Sparkles,
  Bot,
  Trash2,
  ShieldCheck,
  Zap,
  TrendingDown,
  FileSearch,
  CheckCircle2
} from 'lucide-react';

interface Message {
  id: string;
  role: 'user' | 'ai';
  content: string;
  timestamp: Date;
}

interface LatestAssessmentSummary {
  id: string;
  domain: string;
  overall_score: number;
  risk_level: string;
  created_at: string;
}

const PRODUCT_ACTION_CHIPS = [
  { label: '📌 Summarize my last scan', question: 'Can you summarize my last assessment and list the critical findings?' },
  { label: '⚠️ Which domain is weakest?', question: 'Based on all my assessments, which domain has the lowest security score and highest risk?' },
  { label: '📈 Compare all my domains', question: 'Please give me a comparative summary of all my domain assessment scores and their overall posture.' },
  { label: '💡 Top priority fixes', question: 'What are the top 3 priority security fixes I should implement right now across my domains?' },
  { label: '🛡️ How to fix DMARC?', question: 'Explain how I can upgrade my DMARC policy to p=reject safely.' },
];

export default function FloatingAiChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [latestScan, setLatestScan] = useState<LatestAssessmentSummary | null>(null);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'ai',
      content: '👋 Hi! I am your product-connected AI Security Assistant powered by Gemini.\n\nI have access to your live domain assessments, scan history, and findings. Ask me about your last scan, weakest domain, or any protocol doubt!',
      timestamp: new Date()
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const fetchLatestContext = useCallback(async () => {
    try {
      const res = await fetch('/api/assessments?limit=1');
      const data = await res.json();
      if (data.assessments && data.assessments.length > 0) {
        const last = data.assessments[0];
        setLatestScan({
          id: last.id,
          domain: last.domain,
          overall_score: last.overall_score,
          risk_level: last.risk_level,
          created_at: last.created_at
        });
      }
    } catch (e) {
      console.error('Failed to fetch latest assessment context:', e);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchLatestContext();
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, fetchLatestContext, messages]);

  const handleSend = async (questionText?: string) => {
    const textToSend = questionText || input;
    if (!textToSend.trim() || loading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: textToSend,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    if (!questionText) setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assessmentId: 'latest',
          question: textToSend
        })
      });

      const data = await res.json();

      if (data.latestAssessment) {
        setLatestScan(data.latestAssessment);
      }

      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'ai',
        content: res.ok ? data.answer : `Error: ${data.error || 'Failed to get answer.'}`,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, aiMessage]);
    } catch {
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'ai',
        content: 'Unable to connect to AI Assistant. Please check your network.',
        timestamp: new Date()
      }]);
    } finally {
      setLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([
      {
        id: 'welcome',
        role: 'ai',
        content: 'Chat reset. Ask me about your last scan, weakest domain, or any security doubt!',
        timestamp: new Date()
      }
    ]);
  };

  return (
    <>
      {/* Floating Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          id="floating-ai-chat-btn"
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            zIndex: 999,
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '12px 20px',
            background: 'linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)',
            color: '#ffffff',
            border: '1px solid rgba(255, 255, 255, 0.25)',
            borderRadius: '9999px',
            boxShadow: '0 8px 28px rgba(124, 58, 237, 0.45), 0 0 14px rgba(99, 102, 241, 0.35)',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: '13px',
            letterSpacing: '0.02em',
            transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-3px) scale(1.03)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0) scale(1)';
          }}
        >
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Bot size={20} color="#fff" />
            <span style={{
              position: 'absolute',
              top: -2,
              right: -2,
              width: 8,
              height: 8,
              background: '#10b981',
              borderRadius: '50%',
              border: '2px solid #7c3aed'
            }} />
          </div>
          <span>Ask AI Assistant</span>
          <Sparkles size={15} style={{ opacity: 0.9 }} />
        </button>
      )}

      {/* Floating Chat Window */}
      {isOpen && (
        <div
          id="floating-ai-chat-window"
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            width: '430px',
            maxHeight: '640px',
            height: 'calc(100vh - 90px)',
            zIndex: 1000,
            background: 'rgba(15, 23, 42, 0.96)',
            backdropFilter: 'blur(18px)',
            border: '1px solid rgba(124, 58, 237, 0.35)',
            borderRadius: '18px',
            boxShadow: '0 24px 60px rgba(0,0,0,0.7), 0 0 25px rgba(124, 58, 237, 0.3)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            animation: 'fadeIn 0.2s ease-out'
          }}
        >
          {/* Header */}
          <div style={{
            padding: '14px 16px',
            background: 'linear-gradient(90deg, rgba(124, 58, 237, 0.25) 0%, rgba(79, 70, 229, 0.25) 100%)',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 3px 10px rgba(124,58,237,0.4)'
              }}>
                <Bot size={20} color="#fff" />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <h3 style={{ fontSize: '14px', fontWeight: 800, color: '#f8fafc', margin: 0 }}>AI Security Assistant</h3>
                  <span style={{
                    fontSize: '9px',
                    fontWeight: 700,
                    padding: '2px 6px',
                    background: 'rgba(124, 58, 237, 0.35)',
                    color: '#c4b5fd',
                    borderRadius: '4px',
                    border: '1px solid rgba(167, 139, 250, 0.35)'
                  }}>
                    PRODUCT CONNECTED
                  </span>
                </div>
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>Connected to your domain assessments & findings</span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <button
                onClick={clearChat}
                title="Clear chat"
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '6px',
                  borderRadius: '6px'
                }}
              >
                <Trash2 size={15} />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                title="Close chat"
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '6px',
                  borderRadius: '6px'
                }}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Latest Assessment Badge Banner */}
          {latestScan && (
            <div style={{
              padding: '8px 14px',
              background: 'rgba(30, 41, 59, 0.7)',
              borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '12px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden' }}>
                <Zap size={13} color="#38bdf8" />
                <span style={{ color: '#94a3b8' }}>Latest Scan:</span>
                <span style={{ color: '#38bdf8', fontFamily: 'monospace', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {latestScan.domain}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                <span style={{
                  padding: '2px 8px',
                  borderRadius: '9999px',
                  fontSize: '11px',
                  fontWeight: 800,
                  background: latestScan.overall_score >= 80 ? 'rgba(16,185,129,0.2)' : latestScan.overall_score >= 60 ? 'rgba(245,158,11,0.2)' : 'rgba(239,68,68,0.2)',
                  color: latestScan.overall_score >= 80 ? '#10b981' : latestScan.overall_score >= 60 ? '#f59e0b' : '#ef4444',
                  border: `1px solid ${latestScan.overall_score >= 80 ? 'rgba(16,185,129,0.3)' : latestScan.overall_score >= 60 ? 'rgba(245,158,11,0.3)' : 'rgba(239,68,68,0.3)'}`
                }}>
                  {latestScan.overall_score}/100
                </span>
              </div>
            </div>
          )}

          {/* Action Chips */}
          <div style={{
            padding: '8px 12px',
            background: 'rgba(15, 23, 42, 0.6)',
            borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
            overflowX: 'auto',
            whiteSpace: 'nowrap',
            display: 'flex',
            gap: '6px'
          }}>
            {PRODUCT_ACTION_CHIPS.map(chip => (
              <button
                key={chip.label}
                onClick={() => handleSend(chip.question)}
                disabled={loading}
                style={{
                  padding: '5px 12px',
                  background: 'rgba(124, 58, 237, 0.14)',
                  border: '1px solid rgba(124, 58, 237, 0.3)',
                  borderRadius: '9999px',
                  color: '#c4b5fd',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  transition: 'background 0.15s'
                }}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Messages Feed */}
          <div style={{
            flex: 1,
            overflowY: 'auto',
            padding: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px'
          }}>
            {messages.map((m, idx) => (
              <div
                key={m.id}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: m.role === 'user' ? 'flex-end' : 'flex-start',
                  animation: 'fadeIn 0.25s ease-out',
                }}
              >
                {m.role === 'ai' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '4px', marginLeft: '2px' }}>
                    <Sparkles size={12} color="#a78bfa" />
                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#a78bfa', letterSpacing: '0.02em' }}>Gemini AI Assistant</span>
                  </div>
                )}
                <div
                  style={{
                    maxWidth: '88%',
                    padding: '12px 15px',
                    borderRadius: m.role === 'user' ? '16px 16px 2px 16px' : '16px 16px 16px 2px',
                    background: m.role === 'user'
                      ? 'linear-gradient(135deg, #6366f1, #4f46e5)'
                      : 'rgba(26, 35, 53, 0.95)',
                    border: m.role === 'user' ? 'none' : '1px solid rgba(124, 58, 237, 0.25)',
                    color: '#f8fafc',
                    fontSize: '13px',
                    lineHeight: '1.6',
                    boxShadow: m.role === 'user' ? '0 4px 14px rgba(99, 102, 241, 0.3)' : '0 4px 20px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
                  }}
                >
                  {m.role === 'ai' ? (
                    <FormattedAiMessage content={m.content} isNew={idx === messages.length - 1} />
                  ) : (
                    <div style={{ whiteSpace: 'pre-wrap' }}>{m.content}</div>
                  )}
                </div>
                <span style={{ fontSize: '9.5px', color: '#64748b', marginTop: '4px', padding: '0 4px' }}>
                  {m.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}

            {loading && (
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '10px',
                padding: '10px 16px',
                background: 'rgba(26, 35, 53, 0.85)',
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
                <span style={{ fontSize: '12px', color: '#38bdf8', fontWeight: 600, letterSpacing: '0.02em' }}>
                  Gemini AI is analyzing portfolio & generating response...
                </span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Form Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            style={{
              padding: '12px',
              borderTop: '1px solid rgba(255, 255, 255, 0.08)',
              background: 'rgba(15, 23, 42, 0.98)',
              display: 'flex',
              gap: '8px'
            }}
          >
            <input
              type="text"
              className="input-field"
              placeholder="Ask about your last scan, weakest domain..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
              id="floating-ai-input"
              style={{
                flex: 1,
                fontSize: '12.5px',
                padding: '9px 13px',
                background: 'rgba(30, 41, 59, 0.75)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                borderRadius: '8px'
              }}
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              id="floating-ai-send"
              style={{
                padding: '9px 15px',
                background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
                border: 'none',
                borderRadius: '8px',
                color: '#ffffff',
                cursor: input.trim() && !loading ? 'pointer' : 'not-allowed',
                opacity: input.trim() && !loading ? 1 : 0.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              {loading ? <Loader2 size={15} className="animate-spin-slow" /> : <Send size={15} />}
            </button>
          </form>
        </div>
      )}
    </>
  );
}
