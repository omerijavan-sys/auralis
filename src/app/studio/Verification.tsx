'use client';
import { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, Clock, Loader2 } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { DEMO } from '@/lib/env';

interface Request {
  legal_name: string;
  phone: string | null;
  links: string;
  about: string;
  status: 'pending' | 'approved' | 'rejected';
  review_note: string | null;
}

/** Apply for the blue tick. What is typed here is seen only by the person and Auralis admins. */
export function Verification({ userId, verified, onChange }: { userId: string; verified: boolean; onChange: () => void }) {
  const [req, setReq] = useState<Request | null | undefined>(undefined);
  const [form, setForm] = useState({ legal_name: '', phone: '', links: '', about: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (DEMO) return setReq(null);
    const { data } = await supabaseBrowser().from('auralis_verifications')
      .select('legal_name, phone, links, about, status, review_note').eq('user_id', userId).maybeSingle();
    setReq(data as Request | null);
    if (data) setForm({ legal_name: data.legal_name, phone: data.phone ?? '', links: data.links, about: data.about });
  }, [userId]);
  useEffect(() => { load(); onChange(); }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const { error } = await supabaseBrowser().rpc('auralis_request_verification', {
      _legal_name: form.legal_name, _phone: form.phone, _links: form.links, _about: form.about,
    });
    setBusy(false);
    if (error) return setErr(error.message);
    load();
  }
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  const panel = 'glass mt-6 max-w-2xl rounded-[28px] p-6 sm:p-8';
  if (verified) {
    return <div className={panel}><p className="h-display flex items-center gap-2 text-2xl"><BadgeCheck className="h-6 w-6 text-aura-cyan" /> You are verified</p><p className="mt-1 text-sm text-soft">Your songs go live as soon as you release them.</p></div>;
  }
  if (req === undefined) return <div className={panel}><Loader2 className="h-5 w-5 animate-spin" /></div>;
  if (req?.status === 'pending') {
    return <div className={panel}><p className="h-display flex items-center gap-2 text-2xl"><Clock className="h-6 w-6 text-amber-300" /> Waiting for review</p><p className="mt-1 text-sm text-soft">An admin will check what you sent. You can keep uploading; each song is checked before it goes live.</p></div>;
  }
  return (
    <div className={panel}>
      <p className="h-display text-2xl">Get your blue tick</p>
      <p className="mt-1 text-sm text-soft">Show us you are the artist. Only you and Auralis admins see these details.</p>
      {req?.status === 'rejected' && <p className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">Last request was not approved: {req.review_note} You can apply again 7 days after the decision.</p>}
      <form onSubmit={submit} className="mt-5 grid grid-cols-1 gap-3">
        <input className="input" required minLength={3} maxLength={80} value={form.legal_name} onChange={set('legal_name')} placeholder="Your full legal name" />
        <input className="input" type="tel" maxLength={30} value={form.phone} onChange={set('phone')} placeholder="Phone number (optional)" />
        <textarea className="input min-h-[80px]" required minLength={8} maxLength={600} value={form.links} onChange={set('links')} placeholder="Links that prove it's you: YouTube, TikTok, Instagram, Boomplay, Spotify" />
        <textarea className="input min-h-[110px]" required minLength={20} maxLength={1000} value={form.about} onChange={set('about')} placeholder="Your status as an artist: what you make, what you've released, since when" />
        {err && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">{err}</p>}
        <button disabled={busy} className="btn-aura w-fit px-6 py-3">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BadgeCheck className="h-4 w-4" />} Send for review</button>
      </form>
    </div>
  );
}
