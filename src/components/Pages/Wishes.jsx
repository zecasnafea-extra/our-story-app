import React, { useState } from 'react';
import { Lock, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useFirestore } from '../../hooks/useFirestore';
import { notify } from '../../lib/notify';
import { people } from '../../lib/people';
import { addDays, nice, today } from '../../lib/dates';
import { AddButton, Empty, Field, FormSheet, HeaderActions, Sheet, attempt, celebrate } from '../ui';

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

// The jar fills as wishes go in.
const JarPicture = ({ count }) => (
  <svg viewBox="0 0 120 140" className="w-32 mx-auto block" role="img" aria-label={`A jar holding ${count} folded wishes`}>
    <rect x="34" y="6" width="52" height="16" rx="4" fill="#6B1D2E" stroke="#2B2622" strokeWidth="1.5" />
    <path d="M38 22v10c-14 4-22 12-22 26v62a14 14 0 0 0 14 14h60a14 14 0 0 0 14-14V58c0-14-8-22-22-26V22z" fill="#FFFAF2" stroke="#2B2622" strokeWidth="1.5" />
    {Array.from({ length: Math.min(count, 20) }, (_, i) => {
      const x = 24 + (i % 4) * 19 + (Math.floor(i / 4) % 2) * 5;
      const y = 114 - Math.floor(i / 4) * 15;
      return <rect key={i} x={x} y={y} width="17" height="12" rx="2" fill={['#FFE3A3', '#F9C6CF', '#D98A97'][i % 3]} stroke="#2B2622" strokeWidth="1" transform={`rotate(${((i * 47) % 30) - 15} ${x + 8} ${y + 6})`} />;
    })}
  </svg>
);

const Wishes = () => {
  const { documents: wishes, loading, updateDocument, deleteDocument } = useFirestore('wishes');
  const [adding, setAdding] = useState(false);
  const [drawn, setDrawn] = useState(null);
  const open = (w) => !w.unlockDate || w.unlockDate <= today();
  const unfold = async (w) => {
    if (await attempt(() => updateDocument(w.id, { isRevealed: true }))) celebrate();
  };
  const draw = () => {
    const ready = wishes.filter((w) => !w.isRevealed && open(w));
    const w = ready[Math.floor(Math.random() * ready.length)];
    setDrawn(w);
    unfold(w);
  };
  const remove = (id) => window.confirm('Delete this wish for both of you?') && attempt(() => deleteDocument(id));

  return (
    <>
      <HeaderActions><AddButton label="Wish" onClick={() => setAdding(true)} /></HeaderActions>
      <JarPicture count={wishes.filter((w) => !w.isRevealed).length} />
      <p className="hand text-muted text-center">{wishes.filter((w) => !w.isRevealed).length} still folded in the jar</p>
      {wishes.some((w) => !w.isRevealed && open(w)) && <button type="button" className="btn mx-auto mt-2 !flex" onClick={draw}>Draw a wish</button>}
      <div className="grid grid-cols-2 gap-x-3 gap-y-5 mt-4">
        {wishes.map((w, i) => (
          <article key={w.id} className={`sticky-note flex flex-col min-h-[130px] ${i % 2 ? 'pink' : 'yellow'} ${w.isRevealed ? 'reveal' : ''}`}>
            {w.isRevealed
              ? <p className="hand break-words">{w.text}</p>
              : <p className="hand flex items-center gap-1.5">{!open(w) && <Lock size={15} strokeWidth={1.6} />}{open(w) ? 'A folded wish' : `Opens ${nice(w.unlockDate)}`}</p>}
            <div className="flex items-end justify-between gap-1 mt-auto pt-2">
              {w.isRevealed ? <span style={{ fontSize: 11 }}>from {w.createdBy || 'Anonymous'}</span>
                : open(w) ? <button type="button" className="btn-quiet" onClick={() => unfold(w)}>Unfold</button> : <span />}
              <button type="button" className="icon-btn -mr-2 -mb-2" aria-label="Delete wish" onClick={() => remove(w.id)}><Trash2 size={15} strokeWidth={1.6} /></button>
            </div>
          </article>
        ))}
      </div>
      {!wishes.length && (loading ? <Empty>Loading</Empty> : <Empty action="Write the first wish" onAction={() => setAdding(true)}>The jar is waiting.</Empty>)}
      {drawn && (
        <Sheet title="Out of the jar" onClose={() => setDrawn(null)}>
          <div className="sticky-note yellow my-4 text-center">
            <p className="font-hand text-3xl leading-tight break-words">{drawn.text}</p>
            <p className="meta mt-2">from {drawn.createdBy || 'Anonymous'}</p>
          </div>
        </Sheet>
      )}
      {adding && <WishForm onClose={() => setAdding(false)} />}
    </>
  );
};

export default Wishes;
