import React, { useState } from 'react';
import { Lock, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useFirestore } from '../../hooks/useFirestore';
import { notify } from '../../lib/notify';
import { people } from '../../lib/people';
import { addDays, nice, today } from '../../lib/dates';
import { AddButton, Empty, Field, FormSheet, HeaderActions, attempt } from '../ui';

export const WishForm = ({ onClose }) => {
  const { me } = people(useAuth().currentUser);
  const { addDocument } = useFirestore('wishes');
  const [form, setForm] = useState({ text: '', unlockDate: '', anonymous: false });
  const save = async () => {
    await addDocument({ text: form.text.trim(), createdBy: form.anonymous ? 'Anonymous' : me, unlockDate: form.unlockDate || null, isRevealed: false });
    notify('A new wish', 'Something new is in the jar', 'wish');
  };
  return (
    <FormSheet title="Add a wish" onClose={onClose} onSave={save} saveLabel="Put it in the jar">
      <Field label="I wish we could"><textarea className="input" rows="3" required value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} /></Field>
      <Field label="Keep it locked until (optional)"><input className="input" type="date" min={addDays(today(), 1)} value={form.unlockDate} onChange={(e) => setForm({ ...form, unlockDate: e.target.value })} /></Field>
      <label className="flex items-center gap-2"><input type="checkbox" checked={form.anonymous} onChange={(e) => setForm({ ...form, anonymous: e.target.checked })} />Don't say who wrote it</label>
    </FormSheet>
  );
};

const Wishes = () => {
  const { documents: wishes, loading, updateDocument, deleteDocument } = useFirestore('wishes');
  const [adding, setAdding] = useState(false);
  const open = (w) => !w.unlockDate || w.unlockDate <= today();
  const remove = (id) => window.confirm('Delete this wish for both of you?') && attempt(() => deleteDocument(id));

  return (
    <>
      <HeaderActions><AddButton label="Wish" onClick={() => setAdding(true)} /></HeaderActions>
      <p className="hand text-muted">{wishes.filter((w) => !w.isRevealed).length} still folded in the jar</p>
      <div className="grid grid-cols-2 gap-x-3 gap-y-5 mt-4">
        {wishes.map((w, i) => (
          <article key={w.id} className={`sticky-note flex flex-col min-h-[130px] ${i % 2 ? 'pink' : 'yellow'} ${w.isRevealed ? 'reveal' : ''}`}>
            {w.isRevealed
              ? <p className="hand break-words">{w.text}</p>
              : <p className="hand flex items-center gap-1.5">{!open(w) && <Lock size={15} strokeWidth={1.6} />}{open(w) ? 'A folded wish' : `Opens ${nice(w.unlockDate)}`}</p>}
            <div className="flex items-end justify-between gap-1 mt-auto pt-2">
              {w.isRevealed ? <span style={{ fontSize: 11 }}>from {w.createdBy || 'Anonymous'}</span>
                : open(w) ? <button type="button" className="btn-quiet" onClick={() => attempt(() => updateDocument(w.id, { isRevealed: true }))}>Unfold</button> : <span />}
              <button type="button" className="icon-btn -mr-2 -mb-2" aria-label="Delete wish" onClick={() => remove(w.id)}><Trash2 size={15} strokeWidth={1.6} /></button>
            </div>
          </article>
        ))}
      </div>
      {!wishes.length && (loading ? <Empty>Loading</Empty> : <Empty action="Write the first wish" onAction={() => setAdding(true)}>The jar is waiting.</Empty>)}
      {adding && <WishForm onClose={() => setAdding(false)} />}
    </>
  );
};

export default Wishes;
