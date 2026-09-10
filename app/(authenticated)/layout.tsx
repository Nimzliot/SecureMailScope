import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import Sidebar from '@/components/layout/Sidebar';
import FloatingAiChat from '@/components/ai/FloatingAiChat';

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('name, email')
    .eq('user_id', user.id)
    .single();

  return (
    <div className="app-layout">
      <Sidebar
        userEmail={profile?.email || user.email || ''}
        userName={profile?.name || ''}
      />
      <main className="app-main">{children}</main>
      <FloatingAiChat />
    </div>
  );
}

