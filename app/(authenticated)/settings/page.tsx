'use client';

import { useState, useEffect, useCallback } from 'react';
import { Settings, User, Shield, Save, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function SettingsPage() {
  const [name, setName] = useState('');
  const [organization, setOrganization] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const supabase = createClient();

  const fetchProfile = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setEmail(user.email || '');
    const { data } = await supabase.from('profiles').select('*').eq('user_id', user.id).single();
    if (data) {
      setName(data.name || '');
      setOrganization(data.organization || '');
    }
  }, [supabase]);

  useEffect(() => { fetchProfile(); }, [fetchProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await supabase.from('profiles').upsert({
      user_id: user.id,
      name,
      email,
      organization,
    }, { onConflict: 'user_id' });

    setMessage('Settings saved successfully.');
    setSaving(false);
  };

  return (
    <div style={{ maxWidth: '600px' }}>
      <div style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
          <Settings size={20} color="var(--accent-cyan)" />
          <h1 style={{ fontSize: '22px', fontWeight: 800 }}>Settings</h1>
        </div>
        <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Manage your account and profile settings.</p>
      </div>

      <div className="card" style={{ padding: '1.75rem', marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1.25rem' }}>
          <User size={15} color="var(--accent-cyan)" />
          <span style={{ fontSize: '14px', fontWeight: 700 }}>Profile Information</span>
        </div>
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
              Full Name
            </label>
            <input type="text" className="input-field" value={name} onChange={(e) => setName(e.target.value)} placeholder="John Smith" id="settings-name" />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
              Email Address
            </label>
            <input type="email" className="input-field" value={email} disabled style={{ opacity: 0.6 }} />
            <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>Email cannot be changed here.</p>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
              Organization
            </label>
            <input type="text" className="input-field" value={organization} onChange={(e) => setOrganization(e.target.value)} placeholder="Your Company" id="settings-org" />
          </div>
          {message && (
            <div style={{ padding: '8px 12px', background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.25)', borderRadius: '6px', fontSize: '13px', color: '#22c55e' }}>
              {message}
            </div>
          )}
          <button type="submit" className="btn-primary" disabled={saving} style={{ width: 'fit-content', gap: '6px' }} id="settings-save">
            {saving ? <Loader2 size={14} className="animate-spin-slow" /> : <Save size={14} />}
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>

      <div className="card" style={{ padding: '1.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1rem' }}>
          <Shield size={15} color="var(--accent-cyan)" />
          <span style={{ fontSize: '14px', fontWeight: 700 }}>Security Information</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px', color: 'var(--text-secondary)' }}>
          <p>• Your data is protected with Supabase Row Level Security.</p>
          <p>• API keys (Gemini, Supabase service role) are never exposed to the browser.</p>
          <p>• Assessment data is stored server-side and accessible only to your account.</p>
          <p>• All DNS queries use Google and Cloudflare DoH APIs (HTTPS).</p>
        </div>
      </div>
    </div>
  );
}
