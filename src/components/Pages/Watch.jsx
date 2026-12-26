import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { useFirestore } from '../../hooks/useFirestore';
import { notify } from '../../lib/notify';
import { nice, today } from '../../lib/dates';
import { AddButton, Chips, Empty, Field, FormSheet, HeaderActions, Hearts, Sheet, attempt, celebrate, toast } from '../ui';

export const TYPES = {
  movie: { label: 'Movie', spine: 'bg-rose', pill: '!text-[#8A6510] !border-[#8A6510]' },
  series: { label: 'Series', spine: 'bg-berry', pill: '' },
  game: { label: 'Game', spine: 'bg-sage', pill: '!text-[#3F6B59] !border-[#3F6B59]' },
};
const STATUS = [['in-progress', 'Now'], ['not-started', 'Up next'], ['done', 'Finished']];
const GENRES = {
  screen: ['Action', 'Adventure', 'Comedy', 'Romance', 'Drama', 'Horror', 'Thriller', 'Sci-Fi', 'Fantasy', 'Animation', 'Documentary'],
  game: ['Action', 'Adventure', 'Puzzle', 'Simulation', 'Sports', 'Casual', 'Horror'],
};

const statusFields = (status, item) => ({
  status,
  finishedOn: status === 'done' ? item.finishedOn || today() : null,
});

// One tap: +/- an episode or an hour, keeping the status in step.
export const stepProgress = (item, by) => {
  const series = item.type === 'series';
  const key = series ? 'watchedEpisodes' : 'hoursPlayed';
  const max = series ? item.totalEpisodes || Infinity : Infinity;
  const value = Math.min(max, Math.max(0, (Number(item[key]) || 0) + by));
  // Games can run past the estimate, so only you decide when one is finished.
  const status = value === 0 ? 'not-started' : series && value >= max ? 'done' : 'in-progress';
  return { [key]: value, ...statusFields(status, item) };
};

const counts = (item) => ({
  done: Number(item.type === 'series' ? item.watchedEpisodes : item.hoursPlayed) || 0,
  total: Number(item.type === 'series' ? item.totalEpisodes : item.estimatedHours) || 0,
});

const words = (item) => {
  const { done, total } = counts(item);
  if (item.type === 'series') return done ? `episode ${done} of ${total}` : `${total} episodes`;
  if (item.type === 'game') return `${done} of ${total} hours`;
  return item.durationMinutes ? `${item.durationMinutes} min` : '';
};

// One box per episode or hour; long ones become a bar so they stay readable.
const Progress = ({ item }) => {
  const { done, total } = counts(item);
  if (item.type === 'movie' || !total) return null;
  if (total > 24) return <div className="bar"><i style={{ width: `${Math.min(100, (done / total) * 100)}%` }} /></div>;
  return <div className="boxes" aria-hidden="true">{Array.from({ length: total }, (_, n) => <i key={n} className={n < Math.floor(done) ? 'done' : ''} />)}</div>;
};

export const WatchRow = ({ item, onOpen, onUpdate, compact }) => {
  const type = TYPES[item.type] || TYPES.movie;
  const counted = item.type === 'series' || item.type === 'game';
  const unit = item.type === 'series' ? 'episode' : 'hour';
  // Every quick tap can be taken back.
  const update = async (data) => {
    const before = Object.fromEntries(Object.keys(data).map((k) => [k, item[k] ?? (k === 'finishedOn' ? null : 0)]));
    if (!(await attempt(() => onUpdate(item.id, data)))) return;
    if (data.status === 'done' && item.status !== 'done') celebrate();
    toast(`${item.title} updated`, () => onUpdate(item.id, before));
  };
  const finish = () => update(statusFields('done', item));

  if (compact) {
    return (
      <article className="index p-3">
        <div className="flex items-center gap-3">
          <button type="button" className="flex-1 min-w-0 text-left" onClick={() => onOpen(item)}>
            <span className="title block break-words">{item.title}</span>
            <span className="meta block">{[type.label, words(item)].filter(Boolean).join(', ')}</span>
          </button>
          <button type="button" className="btn-blush shrink-0" onClick={() => (counted ? update(stepProgress(item, 1)) : finish())}>
            {counted ? `+ ${unit}` : 'Finish'}
          </button>
        </div>
        <Progress item={item} />
      </article>
    );
  }

  return (
    <article className="index flex overflow-hidden">
      <span className={`${type.spine} shrink-0 w-3.5 border-ink`} style={{ borderRightWidth: 1.5 }} aria-hidden="true" />
      <div className="flex-1 min-w-0 p-3">
        <button type="button" className="block w-full text-left" onClick={() => onOpen(item)}>
          <span className="flex items-start gap-2">
            <span className="title flex-1 min-w-0 break-words">{item.title}</span>
            <span className={`pill ${type.pill}`}>{type.label}</span>
          </span>
          <span className="meta block">
            {[item.categories?.slice(0, 2).join(', '), words(item), item.status === 'done' && item.finishedOn && `finished ${nice(item.finishedOn)}`].filter(Boolean).join(' · ')}
          </span>
          <Progress item={item} />
          {item.rating > 0 && <span className="block mt-1.5"><Hearts value={item.rating} /></span>}
          {item.notes && <span className="hand block mt-1 line-clamp-2">{item.notes}</span>}
        </button>
        <div className="flex flex-wrap gap-2 mt-2">
          {item.status === 'not-started' && <button type="button" className="btn-blush" onClick={() => update(statusFields('in-progress', item))}>Start</button>}
          {item.status === 'in-progress' && counted && (
            <>
              <button type="button" className="btn-blush" onClick={() => update(stepProgress(item, 1))}>+ 1 {unit}</button>
              <button type="button" className="btn-quiet" aria-label={`One ${unit} less`} onClick={() => update(stepProgress(item, -1))}>− 1</button>
            </>
          )}
          {item.status === 'in-progress' && <button type="button" className={counted ? 'btn-quiet' : 'btn-blush'} onClick={finish}>Finish</button>}
          {item.status === 'done' && <button type="button" className="btn-quiet" onClick={() => update(statusFields('not-started', item))}>Again</button>}
          {!item.rating && item.status !== 'not-started' && <button type="button" className="btn-quiet" onClick={() => onOpen(item)}>Rate</button>}
        </div>
      </div>
    </article>
  );
};

export const WatchForm = ({ item, onClose }) => {
  const { addDocument, updateDocument, deleteDocument } = useFirestore('watchlist');
  const [form, setForm] = useState({
    type: 'movie', title: '', status: 'not-started', rating: 0, categories: [], notes: '',
    durationMinutes: '', totalSeasons: 1, totalEpisodes: 10, watchedEpisodes: 0, hoursPlayed: 0, estimatedHours: 10,
    ...item,
  });
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const num = (key, label, extra) => (
    <Field label={label}><input className="input" type="number" inputMode="decimal" min="0" value={form[key]} onChange={set(key)} {...extra} /></Field>
  );

  const save = async () => {
    const { type, rating, categories } = form;
    const data = { type, rating, categories, title: form.title.trim(), notes: form.notes.trim(), ...statusFields(form.status, form) };
    if (type === 'movie') data.durationMinutes = parseInt(form.durationMinutes, 10) || null;
    if (type === 'series') {
      data.totalSeasons = parseInt(form.totalSeasons, 10) || 1;
      data.totalEpisodes = parseInt(form.totalEpisodes, 10) || 1;
      data.watchedEpisodes = Math.min(parseInt(form.watchedEpisodes, 10) || 0, data.totalEpisodes);
    }
    if (type === 'game') {
      data.hoursPlayed = parseFloat(form.hoursPlayed) || 0;
      data.estimatedHours = parseFloat(form.estimatedHours) || 10;
    }
    if (item) return updateDocument(item.id, data);
    await addDocument(data);
    notify('Added to Watch & Play', data.title, 'watchplay');
  };

  return (
    <FormSheet title={item ? 'Edit' : 'Add to Watch & Play'} onClose={onClose} onSave={save}
      onDelete={item && (() => deleteDocument(item.id))}>
      {!item && <Chips value={form.type} onChange={(type) => setForm({ ...form, type, categories: [] })}
        options={Object.entries(TYPES).map(([id, t]) => [id, t.label])} />}
      <Field label="Title"><input className="input" required pattern=".*\S.*" value={form.title} onChange={set('title')} /></Field>
      <Chips value={form.status} onChange={(status) => setForm({ ...form, status })} options={STATUS} />
      {form.type === 'series' && <div className="grid grid-cols-3 gap-2">{num('totalSeasons', 'Seasons')}{num('watchedEpisodes', 'Watched')}{num('totalEpisodes', 'Episodes', { min: 1, required: true })}</div>}
      {form.type === 'game' && <div className="grid grid-cols-2 gap-2">{num('hoursPlayed', 'Hours played', { step: 'any' })}{num('estimatedHours', 'Hours to finish', { step: 'any' })}</div>}
      {form.type === 'movie' && num('durationMinutes', 'Length in minutes (optional)')}
      <div><span className="block meta">Your rating</span><Hearts size={26} value={form.rating} onChange={(rating) => setForm({ ...form, rating })} /></div>
      <div className="flex flex-wrap gap-2">
        {GENRES[form.type === 'game' ? 'game' : 'screen'].map((g) => (
          <button type="button" key={g} className="chip" aria-pressed={form.categories.includes(g)}
            onClick={() => setForm({ ...form, categories: form.categories.includes(g) ? form.categories.filter((c) => c !== g) : [...form.categories, g] })}>{g}</button>
        ))}
      </div>
      <Field label="Notes"><textarea className="input" rows="2" value={form.notes} onChange={set('notes')} /></Field>
    </FormSheet>
  );
};

const Picker = ({ items, onClose, onStart }) => {
  const pool = items.filter((i) => i.status !== 'done');
  const [type, setType] = useState('all');
  const [pick, setPick] = useState(null);
  const choices = pool.filter((i) => type === 'all' || i.type === type);
  const roll = () => {
    const others = choices.length > 1 ? choices.filter((c) => c.id !== pick?.id) : choices;
    setPick(others[Math.floor(Math.random() * others.length)]);
  };
  return (
    <Sheet title="Pick for us" onClose={onClose}>
      <Chips value={type} onChange={(t) => { setType(t); setPick(null); }}
        options={[['all', 'Anything'], ...Object.entries(TYPES).map(([id, t]) => [id, t.label])]} />
      <div className="ticket text-center my-4 px-6 py-5" aria-live="polite">
        <p key={pick?.id} className="font-display font-semibold text-2xl reveal">{pick ? pick.title : choices.length ? 'Ready when you are' : 'Nothing waiting here'}</p>
        {pick && <p className="hand">{TYPES[pick.type]?.label}</p>}
      </div>
      <button type="button" className="btn w-full" disabled={!choices.length} onClick={roll}>{pick ? 'Pick another' : 'Pick one'}</button>
      {pick && pick.status === 'not-started' && <button type="button" className="btn-quiet w-full mt-2" onClick={() => onStart(pick)}>Start this one</button>}
    </Sheet>
  );
};

const Watch = () => {
  const { documents: items, loading, updateDocument } = useFirestore('watchlist');
  const [status, setStatus] = useState(null);
  const [type, setType] = useState('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(undefined); // undefined closed, null new
  const [picking, setPicking] = useState(false);

  // Open on what you are in the middle of, or the queue if nothing is running.
  const tab = status || (items.some((i) => i.status === 'in-progress') ? 'in-progress' : 'not-started');
  const term = search.trim().toLowerCase();
  const shown = items
    .filter((i) => (type === 'all' || i.type === type) && (term ? i.title.toLowerCase().includes(term) : i.status === tab))
    .sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));

  const queue = items.filter((i) => i.status === 'not-started' && (type === 'all' || i.type === type)).slice(0, 8);

  return (
    <>
      <HeaderActions><AddButton label="Add" onClick={() => setEditing(null)} /></HeaderActions>
      <div className="flex gap-2.5 items-center">
        <div className="relative flex-1">
          <Search size={16} strokeWidth={1.6} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input !pl-9" type="search" placeholder="Search" aria-label="Search everything" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <button type="button" className="btn shrink-0 !text-xs" onClick={() => setPicking(true)}>Pick for us</button>
      </div>
      {!term && <div className="tabs mt-4">{STATUS.map(([id, label]) => (
        <button type="button" key={id} aria-pressed={tab === id} onClick={() => setStatus(id)}>{label}</button>
      ))}</div>}
      <div className="my-2"><Chips value={type} onChange={setType} options={[['all', 'All'], ['movie', 'Movies'], ['series', 'Series'], ['game', 'Games']]} /></div>
      <div className="grid gap-3 sm:grid-cols-2">
        {shown.map((item) => <WatchRow key={item.id} item={item} onOpen={setEditing} onUpdate={updateDocument} />)}
      </div>
      {!shown.length && (loading ? <Empty>Loading</Empty> : term ? <Empty>No title matches that search.</Empty>
        : <Empty action="Add something" onAction={() => setEditing(null)}>Nothing on this shelf yet.</Empty>)}
      {!term && tab === 'in-progress' && queue.length > 0 && (
        <>
          <h2 className="label">Up next on the shelf</h2>
          <div className="flex flex-wrap gap-2">{queue.map((i) => <button type="button" key={i.id} className="chip" onClick={() => setEditing(i)}>{i.title}</button>)}</div>
        </>
      )}
      {editing !== undefined && <WatchForm item={editing} onClose={() => setEditing(undefined)} />}
      {picking && <Picker items={items} onClose={() => setPicking(false)}
        onStart={async (i) => { if (await attempt(() => updateDocument(i.id, statusFields('in-progress', i)))) setPicking(false); }} />}
    </>
  );
};

export default Watch;
