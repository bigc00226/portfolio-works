'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

/** いまの段の承認者の操作：承認・差し戻し・却下（コメントつき） */
export function ActionPanel({ id, label }: { id: number; label: string }) {
  const router = useRouter();
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function act(action: 'approve' | 'return' | 'reject') {
    setBusy(true);
    setError('');
    const res = await fetch(`/api/requests/${id}/act`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, comment }) });
    if (!res.ok) {
      setError((await res.json()).error ?? '処理できませんでした');
      setBusy(false);
      return;
    }
    router.refresh();
  }

  return (
    <div className="act-box">
      <h2>{label}として処理</h2>
      <textarea id="comment" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="コメント（任意）" />
      {error && <p className="err">{error}</p>}
      <div className="act-btns">
        <button id="approve" type="button" className="btn primary" disabled={busy} onClick={() => act('approve')}>承認</button>
        <button id="return" type="button" className="btn warn" disabled={busy} onClick={() => act('return')}>差し戻し</button>
        <button id="reject" type="button" className="btn danger" disabled={busy} onClick={() => act('reject')}>却下</button>
      </div>
    </div>
  );
}
