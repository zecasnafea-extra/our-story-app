import React, { useState } from 'react';
import { CalendarPlus, Check } from 'lucide-react';
import { useFirestore } from '../../hooks/useFirestore';
import { notify } from '../../lib/notify';
import { START, nextMilestones, nextYearly, nice, today, until } from '../../lib/dates';
import { AddButton, Chips, Empty, Field, FormSheet, HeaderActions, Hearts } from '../ui';

const KINDS = { event: 'Memory', milestone: 'Milestone', date: 'Date' };

export const MomentForm = ({ item, onClose }) => {
  const { addDocument, updateDocument, deleteDocument } = useFirestore('timeline');
  const [form, setForm] = useState({
    type: 'event', title: '', description: '', date: today(), isCompleted: false,
    ...item, tags: item?.tags?.join(', ') || '',
  });
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const save = async () => {
    const data = {
      type: form.type, title: form.title.trim(), description: form.description, date: form.date,
      tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
      isCompleted: form.type === 'date' ? form.isCompleted : true,
    };
    if (item) return updateDocument(item.id, data);
    await addDocument(data);
    notify('New on your timeline', data.title, 'timeline');
  };
  return (
    <FormSheet title={item ? 'Edit moment' : 'Add a moment'} onClose={onClose} onSave={save} onDelete={item && (() => deleteDocument(item.id))}>
      <Chips value={form.type} onChange={(type) => setForm({ ...form, type })} options={Object.entries(KINDS)} />
      <Field label="Title"><input className="input" required pattern=".*\S.*" value={form.title} onChange={set('title')} /></Field>
      <Field label="Date"><input className="input" type="date" required value={form.date} onChange={set('date')} /></Field>
      <Field label="The story"><textarea className="input" rows="3" value={form.description} onChange={set('description')} /></Field>
      <Field label="Tags, separated by commas"><input className="input" value={form.tags} onChange={set('tags')} /></Field>
      {form.type === 'date' && (
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.isCompleted} onChange={(e) => setForm({ ...form, isCompleted: e.target.checked })} />This date happened</label>
      )}
    </FormSheet>
  );
};

const CountdownForm = ({ item, onClose }) => {
  const { addDocument, updateDocument, deleteDocument } = useFirestore('dateCounters');
  const [form, setForm] = useState({ title: '', date: '', icon: 'heart', repeatsYearly: false, ...item });
  const save = () => {
    const data = { title: form.title.trim(), date: form.date, icon: form.icon, repeatsYearly: form.repeatsYearly };
    return item ? updateDocument(item.id, data) : addDocument(data);
  };
  return (
    <FormSheet title={item ? 'Edit countdown' : 'New countdown'} onClose={onClose} onSave={save} onDelete={item && (() => deleteDocument(item.id))}>
      <Field label="Counting down to"><input className="input" required pattern=".*\S.*" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
      <Field label="Date"><input className="input" type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
      <label className="flex items-center gap-2"><input type="checkbox" checked={form.repeatsYearly} onChange={(e) => setForm({ ...form, repeatsYearly: e.target.checked })} />Comes back every year</label>
    </FormSheet>
  );
};

// Everything still ahead: saved countdowns, planned dates, future moments and our own milestones.
export const useUpcoming = () => {
  const { documents: moments } = useFirestore('timeline');
  const { documents: dates } = useFirestore('dateIdeas');
  const { documents: counters } = useFirestore('dateCounters');
  const now = today();
  return [
    ...counters.map((c) => ({ ...c, date: c.repeatsYearly ? nextYearly(c.date) : c.date, counter: c })),
    ...dates.filter((d) => d.status !== 'completed' && d.plannedFor).map((d) => ({ id: d.id, title: d.title, date: d.plannedFor })),
    ...moments.filter((m) => m.date > now).map((m) => ({ id: m.id, title: m.title, date: m.date })),
    ...nextMilestones(),
  ].filter((e) => e.date >= now).sort((a, b) => a.date.localeCompare(b.date));
};

export const Countdown = ({ when, title, date, onClick, faded }) => (
  <button type="button" className={`tear ${faded ? 'opacity-70' : ''}`} onClick={onClick}>
    <b>{when}</b>
    <span className="block px-2.5 py-1.5">
      <span className="title block break-words">{title}</span>
      <span className="meta">{nice(date, { day: 'numeric', month: 'short' })}</span>
    </span>
  </button>
);

const Entry = ({ entry: e, onClick }) => {
  const body = (
    <>
      <span className="title flex items-center gap-1.5">
        <span className="min-w-0 break-words">{e.title}</span>
        {e.type === 'date' && e.isCompleted && <Check size={15} strokeWidth={2} aria-label="Done" />}
      </span>
      {e.description && <span className="hand block">{e.description}</span>}
      {e.rating > 0 && <span className="block"><Hearts value={e.rating} /></span>}
      {e.tags?.filter(Boolean).length > 0 && <span className="flex flex-wrap gap-1 mt-1">{e.tags.filter(Boolean).map((t) => <span key={t} className="pill">{t}</span>)}</span>}
    </>
  );
  const day = nice(e.date, { weekday: 'short', day: 'numeric', month: 'short' });
  const soon = e.date > today() ? `, ${until(e.date).toLowerCase()}` : '';
  const props = { type: 'button', disabled: e.fromDiary, onClick };

  if (e.type === 'date') {
    return (
      <button {...props} className="flex w-full text-left">
        <span className="stub">
          <b className="font-display font-semibold text-2xl leading-tight">{nice(e.date, { day: '2-digit' })}</b>
          <span className="hand">{nice(e.date, { weekday: 'short' })}</span>
        </span>
        <span className="stub-body">{body}{soon && <span className="meta">{soon.slice(2)}</span>}</span>
      </button>
    );
  }
  return (
    <button {...props} className={`w-full text-left ${e.type === 'milestone' ? 'ticket px-6 py-3' : 'index p-3'}`}>
      <span className={`block ${e.type === 'milestone' ? 'text-xs' : 'meta'}`}>{day}{soon}</span>
      {body}
    </button>
  );
};

const Journey = () => {
  const { documents: moments, loading, updateDocument } = useFirestore('timeline');
  const { documents: dates } = useFirestore('dateIdeas');
  const [kind, setKind] = useState('all');
  const [tag, setTag] = useState(null);
  const [moment, setMoment] = useState(undefined);
  const [countdown, setCountdown] = useState(undefined);
  const upcoming = useUpcoming();
  const { documents: counters } = useFirestore('dateCounters');
  const passed = counters.filter((c) => !c.repeatsYearly && c.date < today());

  // Finished dates from the diary appear here without being typed twice.
  const entries = [
    ...moments.filter((m) => m.date),
    ...dates.filter((d) => d.status === 'completed' && d.doneDate).map((d) => ({
      id: d.id, type: 'date', title: d.title, date: d.doneDate, description: d.memory, rating: d.dateRating, isCompleted: true, fromDiary: true,
    })),
  ];
  const tags = [...new Set(entries.flatMap((e) => e.tags || []).filter(Boolean))];
  const shown = entries
    .filter((e) => (kind === 'all' || e.type === kind) && (!tag || e.tags?.includes(tag)))
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <HeaderActions>
        <button type="button" className="btn-quiet" aria-label="New countdown" onClick={() => setCountdown(null)}><CalendarPlus size={16} strokeWidth={1.6} /></button>
        <AddButton label="Moment" onClick={() => setMoment(null)} />
      </HeaderActions>
      <p className="hand text-muted">since the ninth of December, 2025</p>
      <h2 className="label">Coming up</h2>
      <div className="grid grid-flow-col auto-cols-[46%] sm:auto-cols-[30%] gap-2 overflow-x-auto pb-1 pr-1">
        {upcoming.map((e) => <Countdown key={e.id} when={until(e.date)} title={e.title} date={e.date} onClick={e.counter ? () => setCountdown(e.counter) : undefined} />)}
        {passed.map((c) => <Countdown key={c.id} when="Passed" faded title={c.title} date={c.date} onClick={() => setCountdown(c)} />)}
      </div>
      <div className="mt-3"><Chips value={kind} onChange={setKind} options={[['all', 'All'], ...Object.entries(KINDS)]} /></div>
      {tags.length > 0 && <div className="flex flex-wrap gap-1.5 mt-1">{tags.map((t) => (
        <button type="button" key={t} className="tag" aria-pressed={tag === t} onClick={() => setTag(tag === t ? null : t)}>#{t}</button>
      ))}</div>}
      <ol className="trail mt-1">
        {shown.map((e, i) => (
          <React.Fragment key={e.id}>
            {e.date.slice(0, 7) !== shown[i - 1]?.date.slice(0, 7) && <li className="month"><h2 className="label">{nice(e.date, { month: 'long', year: 'numeric' })}</h2></li>}
            <li className={e.date === today() ? 'is-today' : ''}>
              <Entry entry={e} onClick={() => setMoment(e)} />
              {e.type === 'date' && !e.isCompleted && e.date <= today() && (
                <button type="button" className="btn-blush mt-2" onClick={() => updateDocument(e.id, { isCompleted: true })}>We did this</button>
              )}
            </li>
          </React.Fragment>
        ))}
      </ol>
      {!shown.length && (loading ? <Empty>Loading</Empty> : <Empty action="Add a moment" onAction={() => setMoment(null)}>The first page is still blank.</Empty>)}
      {moment !== undefined && <MomentForm item={moment} onClose={() => setMoment(undefined)} />}
      {countdown !== undefined && <CountdownForm item={countdown} onClose={() => setCountdown(undefined)} />}
    </>
  );
};

export default Journey;
