'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Shield, KeyRound, AlertCircle, CheckCircle, Loader2, ArrowLeft } from 'lucide-react';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const supabase = createClient();

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });

    if (resetError) {
      setError(resetError.message);
      setLoading(false);
      return;
    }

    setSuccessMsg('Verification code sent to your email! Redirecting to OTP verification...');
    setLoading(false);

    setTimeout(() => {
      router.push(`/verify-otp?email=${encodeURIComponent(email)}&type=recovery`);
    }, 1500);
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
      <div style={{ width: '100%', maxWidth: '420px', position: 'relative', zIndex: 1 }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 56,
            height: 56,
            background: 'linear-gradient(135deg, var(--accent-cyan), var(--accent-blue))',
            borderRadius: 14,
            marginBottom: '1rem',
            boxShadow: '0 8px 32px rgba(6,182,212,0.3)',
          }}>
            <KeyRound size={28} color="#fff" />
          </div>
          <h1 style={{ fontSize: '22px', fontWeight: 800, marginBottom: '4px' }}>
            Reset Password
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            Enter your account email to receive an 8-digit password reset OTP code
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
              marginBottom: '1rem',
              fontSize: 13,
              color: '#ef4444',
            }}>
              <AlertCircle size={14} />
              {error}
            </div>
          )}

          {successMsg && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 12px',
              background: 'rgba(16,185,129,0.1)',
              border: '1px solid rgba(16,185,129,0.25)',
              borderRadius: 8,
              marginBottom: '1rem',
              fontSize: 13,
              color: '#10b981',
            }}>
              <CheckCircle size={14} />
              {successMsg}
            </div>
          )}

          <form onSubmit={handleResetRequest} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px', letterSpacing: '0.04em' }}>
                ACCOUNT EMAIL ADDRESS
              </label>
              <input
                type="email"
                className="input-field"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                id="reset-email"
              />
            </div>

            <button
              type="submit"
              className="btn-primary"
              disabled={loading}
              id="reset-submit"
              style={{ width: '100%', padding: '12px' }}
            >
              {loading ? <Loader2 size={16} className="animate-spin-slow" /> : null}
              {loading ? 'Sending OTP...' : 'Send 8-Digit Reset Code / OTP'}
            </button>
          </form>

          <div style={{ marginTop: '1.5rem', textAlign: 'center' }}>
            <Link href="/login" style={{ fontSize: '13px', color: 'var(--text-muted)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <ArrowLeft size={14} /> Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
