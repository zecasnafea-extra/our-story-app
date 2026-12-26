import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useFirestore } from '../../hooks/useFirestore';
import { notify } from '../../lib/notify';
import { people } from '../../lib/people';
import { START, daysBetween, nice, today, until } from '../../lib/dates';
import { Empty, Hearts, attempt } from '../ui';
import { WatchForm, WatchRow } from './Watch';
import { Countdown, MomentForm, useUpcoming } from './Journey';
import { WishForm } from './Wishes';
import { Wheel, headline, useCycle } from './Cycle';

const QUICK = [['memory', 'Memory'], ['wish', 'Wish'], ['watch', 'Watch']];

const Notes = () => {
  const { me, partner } = people(useAuth().currentUser);
  const { documents, addDocument, updateDocument } = useFirestore('notes');
  const [draft, setDraft] = useState(null);
  const find = (name) => documents.find((n) => n.user === name.toLowerCase());
  const mine = find(me);
  const theirs = find(partner);
  const tone = (name) => (name === 'Zeyad' ? 'yellow' : 'pink');
  const save = async () => {
    const ok = await attempt(() => (mine ? updateDocument(mine.id, { note: draft }) : addDocument({ user: me.toLowerCase(), note: draft })));
    if (!ok) return;
    setDraft(null);
    notify('A note for you', `${me} wrote something`, 'note');
  };
  return (
    <section className="grid grid-cols-2 gap-3 mt-6">
      <div className={`sticky-note ${tone(partner)}`}>
        <p className="hand break-words">{theirs?.note || 'No note yet.'}</p>
        <p style={{ fontSize: 11 }} className="mt-1">from {partner}</p>
      </div>
      {draft === null ? (
        <button type="button" className={`sticky-note ${tone(me)}`} onClick={() => setDraft(mine?.note || '')}>
          <span className="hand block break-words">{mine?.note || 'Tap to leave a few words.'}</span>
          <span style={{ fontSize: 11 }} className="block mt-1">from {me}, tap to edit</span>
        </button>
      ) : (
        <div className={`sticky-note ${tone(me)}`}>
          <textarea className="hand w-full bg-transparent resize-none" rows="3" autoFocus aria-label="Your note" value={draft} onChange={(e) => setDraft(e.target.value)} />
          <button type="button" className="btn-quiet" onClick={save}>Leave note</button>
        </div>
      )}
    </section>
  );
};

const Home = ({ go }) => {
  const { logout } = useAuth();
  const { documents: items, updateDocument } = useFirestore('watchlist');
  const { documents: dates } = useFirestore('dateIdeas');
  const { documents: moments } = useFirestore('timeline');
  const upcoming = useUpcoming();
  const cycle = useCycle();
  const [editing, setEditing] = useState(undefined);
  const [quick, setQuick] = useState(null);
  const together = daysBetween(START, today());
  const current = items.filter((i) => i.status === 'in-progress')
    .sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt)).slice(0, 3);
  const finished = dates.filter((d) => d.status === 'completed' && d.doneDate).sort((a, b) => b.doneDate.localeCompare(a.doneDate));
  const lastDate = finished[0];
  const lately = [...moments.filter((m) => m.date && m.date <= today()), ...finished.map((d) => ({ id: d.id, title: d.title, date: d.doneDate }))]
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 2);

  // Anything from this same day in an earlier year.
  const onThisDay = [...moments, ...finished.map((d) => ({ id: d.id, title: d.title, date: d.doneDate }))]
    .filter((m) => m.date && m.date.slice(5) === today().slice(5) && m.date.slice(0, 4) < today().slice(0, 4));

  return (
    <>
      <section className="ticket flex items-center justify-between gap-3 px-6 py-3">
        <div>
          <p className="uppercase" style={{ fontSize: 11, letterSpacing: '0.1em' }}>Days together</p>
          <p className="font-display font-semibold" style={{ fontSize: 58, lineHeight: 1.05 }}>{together}</p>
        </div>
        <p className="hand text-right">since the ninth<br />of December, 2025</p>
      </section>

      <div className="grid grid-cols-3 gap-2.5 mt-4">
        {QUICK.map(([id, label]) => (
          <button type="button" key={id} className="quick" aria-label={`Add ${label.toLowerCase()}`}
            onClick={() => (id === 'watch' ? setEditing(null) : setQuick(id))}>
            <Plus size={15} strokeWidth={1.6} className="text-berry" />{label}
          </button>
        ))}
      </div>

      {onThisDay.map((m) => (
        <button type="button" key={m.id} className="index w-full text-left p-3 mt-4 !bg-blush" onClick={() => go('journey')}>
          <span className="hand block">{Number(today().slice(0, 4)) - Number(m.date.slice(0, 4)) === 1 ? 'A year ago today' : `On this day in ${m.date.slice(0, 4)}`}</span>
          <span className="title">{m.title}</span>
        </button>
      ))}

      <h2 className="label">On the sofa right now</h2>
      <div className="grid gap-3">
        {current.map((item) => <WatchRow compact key={item.id} item={item} onOpen={setEditing} onUpdate={updateDocument} />)}
      </div>
      {!current.length && <Empty action="Choose something" onAction={() => go('watch')}>The sofa is free tonight.</Empty>}

      {lately.length > 0 && (
        <>
          <h2 className="label">Lately</h2>
          <button type="button" className="hand text-left min-h-[32px]" onClick={() => go('journey')}>
            {lately.map((m) => `${nice(m.date, { day: 'numeric', month: 'short' })}, ${m.title}`).join('  ·  ')}
          </button>
        </>
      )}

      <h2 className="label">Coming up</h2>
      <div className="grid grid-cols-2 gap-2.5">
        {upcoming.slice(0, 2).map((e) => <Countdown key={e.id} when={until(e.date)} title={e.title} date={e.date} onClick={() => go('journey')} />)}
      </div>

      {lastDate && (
        <>
          <h2 className="label">Last date</h2>
          <button type="button" className="w-full flex items-center justify-between gap-3 bg-card border-ink text-left px-4 py-3" style={{ borderWidth: 1.5, borderLeft: '14px solid #6B1D2E', borderRadius: 4 }} onClick={() => go('dates')}>
            <span className="title min-w-0 truncate">{lastDate.title} · {nice(lastDate.doneDate, { day: 'numeric', month: 'short' })}</span>
            {lastDate.dateRating > 0 && <Hearts value={lastDate.dateRating} />}
          </button>
        </>
      )}

      <Notes />

      <button type="button" className="index w-full flex items-center gap-3 p-3 mt-5 text-left" onClick={() => go('cycle')}>
        <span className="shrink-0 w-16"><Wheel summary={cycle.summary} size={64} /></span>
        <span className="min-w-0">
          <span className="title block">Cycle</span>
          <span className="meta block">{headline(cycle.summary)}</span>
        </span>
      </button>

      <div className="flex justify-end mt-2">
        <button type="button" className="text-link" onClick={() => logout()}>Log out</button>
      </div>
      {editing !== undefined && <WatchForm item={editing} onClose={() => setEditing(undefined)} />}
      {quick === 'memory' && <MomentForm onClose={() => setQuick(null)} />}
      {quick === 'wish' && <WishForm onClose={() => setQuick(null)} />}
    </>
  );
};

export default Home;
