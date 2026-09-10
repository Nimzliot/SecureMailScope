'use client';

import { useState, useEffect } from 'react';
import { Copy, Check, Terminal, ShieldAlert, ShieldCheck, Zap } from 'lucide-react';

interface FormattedAiMessageProps {
  content: string;
  isNew?: boolean;
  onAnimationComplete?: () => void;
}

export default function FormattedAiMessage({
  content,
  isNew = false,
  onAnimationComplete,
}: FormattedAiMessageProps) {
  const [displayedText, setDisplayedText] = useState(isNew ? '' : content);
  const [isTyping, setIsTyping] = useState(isNew);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Typewriter effect for newly arrived AI messages
  useEffect(() => {
    if (!isNew) {
      setDisplayedText(content);
      setIsTyping(false);
      return;
    }

    setIsTyping(true);
    let index = 0;
    const chunkSize = Math.max(1, Math.floor(content.length / 50));
    
    const interval = setInterval(() => {
      index += chunkSize;
      if (index >= content.length) {
        setDisplayedText(content);
        setIsTyping(false);
        clearInterval(interval);
        if (onAnimationComplete) onAnimationComplete();
      } else {
        setDisplayedText(content.slice(0, index));
      }
    }, 15);

    return () => clearInterval(interval);
  }, [content, isNew, onAnimationComplete]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(text);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  // Helper to render formatted lines with markdown badges, code, bolding, and lists
  const renderFormattedContent = (rawText: string) => {
    const lines = rawText.split('\n');

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {lines.map((line, idx) => {
          const trimmed = line.trim();
          if (!trimmed) return <div key={idx} style={{ height: '4px' }} />;

          // Code block / TXT record (e.g., v=spf1, v=DMARC1, _mta-sts)
          if (
            trimmed.startsWith('v=') ||
            trimmed.startsWith('`') ||
            trimmed.includes('include:') ||
            trimmed.includes('_dmarc.')
          ) {
            const cleanCode = trimmed.replace(/^`|`$/g, '');
            return (
              <div
                key={idx}
                style={{
                  position: 'relative',
                  margin: '4px 0',
                  padding: '10px 14px',
                  background: 'rgba(9, 14, 26, 0.95)',
                  border: '1px solid rgba(6, 182, 212, 0.3)',
                  borderRadius: '8px',
                  fontFamily: 'Consolas, Monaco, monospace',
                  fontSize: '12px',
                  color: '#38bdf8',
                  overflowX: 'auto',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  boxShadow: 'inset 0 0 10px rgba(6, 182, 212, 0.1)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
                  <Terminal size={13} color="#06b6d4" style={{ flexShrink: 0 }} />
                  <span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>{cleanCode}</span>
                </div>
                <button
                  type="button"
                  onClick={() => copyToClipboard(cleanCode)}
                  title="Copy snippet"
                  style={{
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '4px',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    padding: '4px 8px',
                    fontSize: '11px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    flexShrink: 0,
                  }}
                >
                  {copiedCode === cleanCode ? <Check size={12} color="#10b981" /> : <Copy size={12} />}
                  <span>{copiedCode === cleanCode ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            );
          }

          // Bullet list items starting with * or - or •
          const isBullet = /^[*\-•]\s+/.test(trimmed);
          const bulletText = isBullet ? trimmed.replace(/^[*\-•]\s+/, '') : trimmed;

          // Parse inline bolding **text**
          const parts = bulletText.split(/(\*\*.*?\*\*)/g);

          const formattedLine = parts.map((part, pIdx) => {
            if (part.startsWith('**') && part.endsWith('**')) {
              const cleanBold = part.slice(2, -2);

              // Domain Highlight
              if (cleanBold.includes('.com') || cleanBold.includes('.io') || cleanBold.includes('.net') || cleanBold.includes('.in') || cleanBold.includes('.org')) {
                return (
                  <span
                    key={pIdx}
                    style={{
                      fontFamily: 'monospace',
                      fontWeight: 800,
                      color: '#06b6d4',
                      background: 'rgba(6, 182, 212, 0.14)',
                      padding: '2px 7px',
                      borderRadius: '5px',
                      border: '1px solid rgba(6, 182, 212, 0.3)',
                    }}
                  >
                    {cleanBold}
                  </span>
                );
              }

              // Score Highlight (e.g., Score: 56/100)
              if (cleanBold.includes('/100') || cleanBold.toLowerCase().includes('score')) {
                return (
                  <span
                    key={pIdx}
                    style={{
                      fontWeight: 800,
                      color: '#f59e0b',
                      background: 'rgba(245, 158, 11, 0.14)',
                      padding: '2px 6px',
                      borderRadius: '4px',
                    }}
                  >
                    {cleanBold}
                  </span>
                );
              }

              // Risk Level Highlight (e.g., POOR, HIGH, OPTIMIZED)
              if (
                cleanBold.includes('POOR') ||
                cleanBold.includes('HIGH') ||
                cleanBold.includes('FAIL') ||
                cleanBold.includes('CRITICAL')
              ) {
                return (
                  <span
                    key={pIdx}
                    style={{
                      fontWeight: 800,
                      color: '#ef4444',
                      background: 'rgba(239, 68, 68, 0.15)',
                      padding: '2px 7px',
                      borderRadius: '4px',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                    }}
                  >
                    {cleanBold}
                  </span>
                );
              }

              return (
                <strong key={pIdx} style={{ fontWeight: 700, color: '#f8fafc' }}>
                  {cleanBold}
                </strong>
              );
            }
            return <span key={pIdx}>{part}</span>;
          });

          if (isBullet) {
            return (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px',
                  paddingLeft: '4px',
                }}
              >
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, #a78bfa, #06b6d4)',
                    marginTop: '7px',
                    flexShrink: 0,
                    boxShadow: '0 0 8px rgba(167, 139, 250, 0.6)',
                  }}
                />
                <div style={{ flex: 1, lineHeight: '1.65' }}>{formattedLine}</div>
              </div>
            );
          }

          return (
            <div key={idx} style={{ lineHeight: '1.65' }}>
              {formattedLine}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div style={{ position: 'relative' }}>
      {renderFormattedContent(displayedText)}
      {isTyping && (
        <span
          style={{
            display: 'inline-block',
            width: '7px',
            height: '14px',
            background: '#06b6d4',
            marginLeft: '4px',
            borderRadius: '2px',
            verticalAlign: 'middle',
            animation: 'pulse 0.8s infinite alternate',
            boxShadow: '0 0 8px #06b6d4',
          }}
        />
      )}
    </div>
  );
}
