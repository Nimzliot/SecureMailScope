'use client';

import { useState, useRef, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Shield, KeyRound, AlertCircle, CheckCircle2, Loader2, ArrowLeft, RefreshCw } from 'lucide-react';

function VerifyOtpContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const supabase = createClient();

  const initialEmail = searchParams.get('email') || '';
  const otpType = (searchParams.get('type') as 'signup' | 'recovery' | 'email') || 'signup';

  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState(['', '', '', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const handleChange = (index: number, value: string) => {
    // Check for 6 to 8 digit paste
    const cleaned = value.replace(/\D/g, '');
    if (cleaned.length >= 6) {
      const digits = cleaned.slice(0, 8).split('');
      const newOtp = ['', '', '', '', '', '', '', ''];
      digits.forEach((d, i) => {
        if (i < 8) newOtp[i] = d;
      });
      setOtp(newOtp);
      inputRefs.current[Math.min(digits.length - 1, 7)]?.focus();
      return;
    }

    // Normal typing: extract the latest entered character
    const char = value.slice(-1);
    const newOtp = [...otp];
    newOtp[index] = char;
    setOtp(newOtp);

    if (char && index < 7) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerify = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const token = otp.join('');
    if (token.length < 6) {
      setError('Please enter the OTP verification code.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      let verifyType: 'signup' | 'recovery' | 'email' = 'signup';
      if (otpType === 'recovery') verifyType = 'recovery';
      else if (otpType === 'email') verifyType = 'email';

      let { data, error: verifyErr } = await supabase.auth.verifyOtp({
        email,
        token,
        type: verifyType,
      });

      // Fallback verification for signup/email token variations
      if (verifyErr && (verifyType === 'signup' || verifyType === 'email')) {
        const altType = verifyType === 'signup' ? 'email' : 'signup';
        const fallback = await supabase.auth.verifyOtp({
          email,
          token,
          type: altType,
        });

        if (!fallback.error) {
          verifyErr = null;
          data = fallback.data;
        }
      }

      if (verifyErr) {
        setError(verifyErr.message || 'Invalid or expired OTP code.');
        setLoading(false);
        return;
      }

      setSuccess('OTP verified successfully! Redirecting...');
      setTimeout(() => {
        if (otpType === 'recovery') {
          router.push('/reset-password');
        } else {
          router.push('/dashboard');
        }
        router.refresh();
      }, 1000);
    } catch {
      setError('Failed to verify OTP code.');
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email) {
      setError('Please enter your email address first.');
      return;
    }

    setResending(true);
    setError('');
    setSuccess('');

    try {
      if (otpType === 'recovery') {
        await supabase.auth.resetPasswordForEmail(email);
      } else {
        await supabase.auth.resend({ type: 'signup', email });
      }
      setSuccess('A new OTP code has been sent to your email!');
    } catch {
      setError('Failed to resend OTP. Please try again.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--bg-primary)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '2rem',
      position: 'relative',
    }}>
      <div style={{ width: '100%', maxWidth: '460px', position: 'relative', zIndex: 1 }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 56,
            height: 56,
            background: 'linear-gradient(135deg, #7c3aed, #06b6d4)',
            borderRadius: 14,
            marginBottom: '1rem',
            boxShadow: '0 8px 32px rgba(124, 58, 237, 0.35)',
          }}>
            <KeyRound size={28} color="#fff" />
          </div>
          <h1 style={{ fontSize: '22px', fontWeight: 800, marginBottom: '4px' }}>
            Verify OTP Code
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            We sent an 8-digit verification code to <strong style={{ color: 'var(--accent-cyan)' }}>{email || 'your email'}</strong>
          </p>
        </div>

        <div className="card" style={{ padding: '2rem' }}>
          {error && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 12px',
              background: 'rgba(239,68,68,0.1)',
              border: '1px solid rgba(239,68,68,0.25)',
              borderRadius: 8,
              marginBottom: '1.25rem',
              fontSize: 13,
              color: '#ef4444',
            }}>
              <AlertCircle size={14} />
              {error}
            </div>
          )}

          {success && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 12px',
              background: 'rgba(16,185,129,0.1)',
              border: '1px solid rgba(16,185,129,0.25)',
              borderRadius: 8,
              marginBottom: '1.25rem',
              fontSize: 13,
              color: '#10b981',
            }}>
              <CheckCircle2 size={14} />
              {success}
            </div>
          )}

          <form onSubmit={handleVerify} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {!initialEmail && (
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  CONFIRM EMAIL ADDRESS
                </label>
                <input
                  type="email"
                  className="input-field"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '10px', textAlign: 'center', letterSpacing: '0.04em' }}>
                ENTER 8-DIGIT OTP CODE
              </label>

              <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                {otp.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => { inputRefs.current[idx] = el; }}
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    value={digit}
                    onChange={(e) => handleChange(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                    style={{
                      width: '38px',
                      height: '48px',
                      textAlign: 'center',
                      fontSize: '18px',
                      fontWeight: 800,
                      background: 'rgba(15, 23, 42, 0.9)',
                      border: '1px solid rgba(255, 255, 255, 0.15)',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      outline: 'none',
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#06b6d4';
                      e.target.style.boxShadow = '0 0 0 3px rgba(6,182,212,0.2)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = 'rgba(255, 255, 255, 0.15)';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="btn-primary"
              disabled={loading || otp.join('').length < 6}
              style={{ width: '100%', padding: '12px', marginTop: '6px' }}
            >
              {loading ? <Loader2 size={16} className="animate-spin-slow" /> : null}
              {loading ? 'Verifying Code...' : 'Verify & Continue'}
            </button>
          </form>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '1.5rem', fontSize: '13px' }}>
            <Link href="/login" style={{ color: 'var(--text-muted)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <ArrowLeft size={14} /> Back to Sign In
            </Link>

            <button
              onClick={handleResend}
              disabled={resending}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--accent-cyan)',
                cursor: 'pointer',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              {resending ? <Loader2 size={13} className="animate-spin-slow" /> : <RefreshCw size={13} />}
              Resend OTP
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function VerifyOtpPage() {
  return (
    <Suspense fallback={<div style={{ padding: '2rem', color: '#94a3b8' }}>Loading OTP Verification...</div>}>
      <VerifyOtpContent />
    </Suspense>
  );
}
