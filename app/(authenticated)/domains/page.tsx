'use client';

import { useState, useCallback, useEffect } from 'react';
import { Globe, Plus, Trash2, Loader2, Zap } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface Domain {
  id: string;
  domain: string;
  created_at: string;
}

export default function DomainsPage() {
  const [domains, setDomains] = useState<Domain[]>([]);
  const [newDomain, setNewDomain] = useState('');
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const supabase = createClient();

  const fetchDomains = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase.from('domains').select('*').eq('user_id', user.id).order('created_at', { ascending: false });
    setDomains(data || []);
    setLoading(false);
  }, [supabase]);

  useEffect(() => { fetchDomains(); }, [fetchDomains]);

  const addDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const domain = newDomain.trim().toLowerCase();
    const domainRegex = /^[a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;
    if (!domainRegex.test(domain)) {
      setError('Please enter a valid domain (e.g. example.com)');
      return;
    }

    setAdding(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error: insertError } = await supabase.from('domains').insert({ user_id: user.id, domain });
    if (insertError) {
      setError(insertError.message.includes('unique') ? 'Domain already added.' : insertError.message);
    } else {
      setNewDomain('');
      fetchDomains();
    }
    setAdding(false);
  };

  const deleteDomain = async (id: string) => {
    await supabase.from('domains').delete().eq('id', id);
    fetchDomains();
  };

  return (
    <div style={{ maxWidth: '700px' }}>
      <div style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
          <Globe size={20} color="var(--accent-cyan)" />
          <h1 style={{ fontSize: '22px', fontWeight: 800 }}>Monitored Domains</h1>
        </div>
        <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Add domains you want to track and assess.</p>
      </div>

      {/* Add domain */}
      <div className="card" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
        <form onSubmit={addDomain} style={{ display: 'flex', gap: '10px' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Globe size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              className="input-field"
              placeholder="example.com"
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              style={{ paddingLeft: '34px' }}
              id="new-domain-input"
            />
          </div>
          <button type="submit" className="btn-primary" disabled={adding || !newDomain.trim()} style={{ gap: '6px' }}>
            {adding ? <Loader2 size={14} className="animate-spin-slow" /> : <Plus size={14} />}
            Add
          </button>
        </form>
        {error && <p style={{ fontSize: '12px', color: '#ef4444', marginTop: '8px' }}>{error}</p>}
      </div>

      {/* Domain list */}
      <div className="card" style={{ overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '3rem', display: 'flex', justifyContent: 'center' }}>
            <Loader2 size={20} color="var(--accent-cyan)" className="animate-spin-slow" />
          </div>
        ) : domains.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            No domains added yet. Add a domain to start monitoring.
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>DOMAIN</th>
                <th>ADDED</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {domains.map(d => (
                <tr key={d.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Zap size={13} color="var(--accent-cyan)" />
                      <span style={{ fontFamily: 'monospace', fontWeight: 600, color: 'var(--text-primary)', fontSize: '13px' }}>{d.domain}</span>
                    </div>
                  </td>
                  <td style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    {new Date(d.created_at).toLocaleDateString()}
                  </td>
                  <td>
                    <button
                      onClick={() => deleteDomain(d.id)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '4px' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
