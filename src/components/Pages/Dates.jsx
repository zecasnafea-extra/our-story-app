import React, { useState } from 'react';
import { useFirestore } from '../../hooks/useFirestore';
import { notify } from '../../lib/notify';
import { nice, today, until } from '../../lib/dates';
import { AddButton, Chips, Empty, Field, FormSheet, HeaderActions, Hearts } from '../ui';

export const CATEGORIES = [
  ['fun-activities', 'Fun'], ['home-date', 'At home'], ['outdoor', 'Outdoor'],
  ['dinner-food', 'Food'], ['travel', 'Travel'], ['special', 'Special'],
];
const categoryName = (id) => CATEGORIES.find(([c]) => c === id)?.[1];

const DateForm = ({ item, done, onClose }) => {
  const { addDocument, updateDocument, deleteDocument } = useFirestore('dateIdeas');
  const [form, setForm] = useState({
    title: '', category: 'fun-activities', estimatedPrice: '', notes: '', plannedFor: '', place: '', memory: '', dateRating: 0,
    ...item,
    status: done ? 'completed' : item?.status || 'waiting',
    // A date finished before the diary existed has no day; don't invent one.
    doneDate: item?.doneDate || (done && item?.status !== 'completed' ? (item?.plannedFor && item.plannedFor <= today() ? item.plannedFor : today()) : ''),
  });
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const happened = form.status === 'completed';

  const save = async () => {
    const data = {
      title: form.title.trim(), category: form.category, notes: form.notes,
      estimatedPrice: parseFloat(form.estimatedPrice) || 0,
      status: happened ? 'completed' : form.plannedFor ? 'planned' : 'waiting',
      plannedFor: form.plannedFor || null,
      doneDate: happened ? form.doneDate : null,
      place: form.place, memory: form.memory, dateRating: form.dateRating,
    };
    if (item) await updateDocument(item.id, data);
    else await addDocument(data);
    if (happened && item?.status !== 'completed') notify('A date for the diary', data.title, 'date');
    else if (!item) notify('New date idea', data.title, 'date');
  };

  return (
    <FormSheet title={happened ? 'Our date' : item ? 'Edit idea' : 'New date idea'} onClose={onClose} onSave={save}
      saveLabel={happened ? 'Save to diary' : 'Save'} onDelete={item && (() => deleteDocument(item.id))}>
      <Field label="What"><input className="input" required pattern=".*\S.*" value={form.title} onChange={set('title')} /></Field>
      <Chips value={form.category} onChange={(category) => setForm({ ...form, category })} options={CATEGORIES.map(([id, label]) => [id, label])} />
      {happened ? (
        <>
          <Field label="When it happened"><input className="input" type="date" required max={today()} value={form.doneDate} onChange={set('doneDate')} /></Field>
          <Field label="Where"><input className="input" value={form.place} onChange={set('place')} /></Field>
          <Field label="The part we want to remember"><textarea className="input" rows="3" value={form.memory} onChange={set('memory')} /></Field>
          <div><span className="block meta">How was it</span><Hearts size={26} value={form.dateRating} onChange={(dateRating) => setForm({ ...form, dateRating })} /></div>
        </>
      ) : (
        <>
          <Field label="Planned for (leave empty if not set)"><input className="input" type="date" value={form.plannedFor || ''} onChange={set('plannedFor')} /></Field>
          <Field label="Rough cost"><input className="input" type="number" min="0" step="any" value={form.estimatedPrice || ''} onChange={set('estimatedPrice')} /></Field>
          <Field label="Notes"><textarea className="input" rows="2" value={form.notes} onChange={set('notes')} /></Field>
        </>
      )}
    </FormSheet>
  );
};

// A diary entry: the wine stub holds the day, the card holds the memory.
export const Ticket = ({ date, onClick }) => (
  <button type="button" className="flex w-full text-left min-h-[92px]" onClick={onClick}>
    <span className="stub">
      <b className="font-display font-semibold" style={{ fontSize: 28, lineHeight: 1.1 }}>{date.doneDate ? nice(date.doneDate, { day: '2-digit' }) : '?'}</b>
      {date.doneDate && <span className="hand">{nice(date.doneDate, { weekday: 'long' })}</span>}
    </span>
    <span className="stub-body">
      <span className="title block truncate">{[date.title, date.place].filter(Boolean).join(', ')}</span>
      {date.memory && <span className="hand block line-clamp-2">{date.memory}</span>}
      {!date.doneDate && <span className="block meta underline">Add the day it happened</span>}
      <span className="flex items-center justify-between gap-2 mt-1">
        <span className="pill">{categoryName(date.category) || 'Date'}</span>
        {date.dateRating > 0 && <Hearts value={date.dateRating} />}
      </span>
    </span>
  </button>
);

const Idea = ({ idea, picked, onEdit, onDone }) => (
  <article className={`index flex overflow-hidden ${picked ? '!bg-blush' : ''}`} ref={picked ? (el) => el?.scrollIntoView({ block: 'center' }) : null}>
    {idea.plannedFor && (
      <span className="shrink-0 w-[62px] bg-wine text-ticket flex flex-col items-center justify-center">
        <b className="font-display font-semibold text-2xl leading-none">{nice(idea.plannedFor, { day: '2-digit' })}</b>
        <span className="hand">{nice(idea.plannedFor, { month: 'short' })}</span>
      </span>
    )}
    <div className="flex-1 min-w-0 p-3">
      {picked && <p className="hand text-wine">How about this one?</p>}
      <button type="button" className="block w-full text-left" onClick={onEdit}>
        <span className="flex items-start gap-2">
          <span className="title flex-1 min-w-0 break-words">{idea.title}</span>
          <span className="pill">{categoryName(idea.category) || 'Date'}</span>
        </span>
        <span className="meta block">
          {[idea.plannedFor ? until(idea.plannedFor) : idea.status === 'planned' && 'Planned', idea.estimatedPrice > 0 && `about ${idea.estimatedPrice}`].filter(Boolean).join(' · ')}
        </span>
        {idea.notes && <span className="hand block">{idea.notes}</span>}
      </button>
      <button type="button" className="btn-quiet mt-2" onClick={onDone}>We did this</button>
    </div>
  </article>
);

const Dates = () => {
  const { documents: all, loading } = useFirestore('dateIdeas');
  const [view, setView] = useState('ideas');
  const [category, setCategory] = useState('all');
  const [form, setForm] = useState(null); // { item, done }
  const [suggestion, setSuggestion] = useState(null);

  const inCategory = all.filter((d) => category === 'all' || d.category === category);
  const ideas = inCategory.filter((d) => d.status !== 'completed')
    .sort((a, b) => (a.plannedFor || '9999').localeCompare(b.plannedFor || '9999'));
  const diary = inCategory.filter((d) => d.status === 'completed')
    .sort((a, b) => (b.doneDate || '').localeCompare(a.doneDate || ''));
  const month = (d) => (d.doneDate ? nice(d.doneDate, { month: 'long', year: 'numeric' }) : 'No day yet');
  const surprise = () => setSuggestion(ideas[Math.floor(Math.random() * ideas.length)]?.id);
  const add = () => setForm({ done: view === 'diary' });

  return (
    <>
      <HeaderActions><AddButton label={view === 'ideas' ? 'Idea' : 'Past date'} onClick={add} /></HeaderActions>
      <div className="tabs mt-1">
        <button type="button" aria-pressed={view === 'ideas'} onClick={() => setView('ideas')}>Want to do</button>
        <button type="button" aria-pressed={view === 'diary'} onClick={() => setView('diary')}>Our diary</button>
      </div>
      <div className="mt-2"><Chips value={category} onChange={setCategory} options={[['all', 'All'], ...CATEGORIES]} /></div>

      {view === 'ideas' ? (
        <div className="grid gap-3 mt-3">
          {ideas.length > 1 && <button type="button" className="btn-blush justify-self-start" onClick={surprise}>Pick one for us</button>}
          {ideas.map((d) => <Idea key={d.id} idea={d} picked={suggestion === d.id} onEdit={() => setForm({ item: d })} onDone={() => setForm({ item: d, done: true })} />)}
        </div>
      ) : (
        diary.map((d, i) => (
          <React.Fragment key={d.id}>
            {(i === 0 || month(diary[i - 1]) !== month(d)) && <h2 className="label">{month(d)}</h2>}
            <div className="mb-2"><Ticket date={d} onClick={() => setForm({ item: d, done: true })} /></div>
          </React.Fragment>
        ))
      )}
      {!(view === 'ideas' ? ideas : diary).length && (loading ? <Empty>Loading</Empty>
        : <Empty action={view === 'ideas' ? 'Add an idea' : 'Add a past date'} onAction={add}>{view === 'ideas' ? 'Nothing on the wish list for this yet.' : 'No pages in the diary yet.'}</Empty>)}
      {form && <DateForm {...form} onClose={() => setForm(null)} />}
    </>
  );
};

export default Dates;
