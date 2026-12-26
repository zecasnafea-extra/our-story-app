import React, { useEffect, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { useFirestore } from '../../hooks/useFirestore';
import { PHASES, summarize } from '../../lib/cycle';
import { daysBetween, nice, today } from '../../lib/dates';
import { Empty, Field, FormSheet, attempt } from '../ui';

export const useCycle = () => {
  const logs = useFirestore('cycleLogs');
  const [settings, setSettings] = useState({});
  useEffect(() => onSnapshot(doc(db, 'settings', 'cycle'), (s) => setSettings(s.data() || {}), console.error), []);
  return { ...logs, settings, summary: summarize(logs.documents, settings, today()) };
};

export const headline = (s) => {
  if (!s.last) return 'No periods logged yet';
  if (s.onPeriod) return `Period, day ${s.day}`;
  if (s.daysToNext > 0) return `Next period in about ${s.daysToNext} ${s.daysToNext === 1 ? 'day' : 'days'}`;
  if (s.daysToNext === 0) return 'Period expected today';
  return `${-s.daysToNext} ${s.daysToNext === -1 ? 'day' : 'days'} later than expected`;
};

const LogForm = ({ item, onClose, api }) => {
  const [form, setForm] = useState({ start: today(), end: '', ...item });
  const save = () => {
    const data = { start: form.start, end: form.end || null };
    const clash = api.documents.some((l) => l.id !== item?.id && l.start === data.start);
    if (clash) { alert('A period starting that day is already logged.'); return Promise.reject(new Error('duplicate')); }
    return item ? api.updateDocument(item.id, data) : api.addDocument(data);
  };
  return (
    <FormSheet title={item ? 'Edit period' : 'Log a period'} onClose={onClose} onSave={save} onDelete={item && (() => api.deleteDocument(item.id))}>
      <Field label="Started"><input className="input" type="date" required max={today()} value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} /></Field>
      <Field label="Ended (leave empty if it hasn't)"><input className="input" type="date" min={form.start} max={today()} value={form.end || ''} onChange={(e) => setForm({ ...form, end: e.target.value })} /></Field>
    </FormSheet>
  );
};

const UsualForm = ({ settings, onClose }) => {
  const [form, setForm] = useState({ cycleLength: 28, periodLength: 5, ...settings });
  const input = (key, label, min, max) => (
    <Field label={label}><input className="input" type="number" required min={min} max={max} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></Field>
  );
  return (
    <FormSheet title="Usual lengths" onClose={onClose}
      onSave={() => setDoc(doc(db, 'settings', 'cycle'), { cycleLength: Number(form.cycleLength), periodLength: Number(form.periodLength) })}>
      <p className="meta">Used until there are enough logged periods to work them out.</p>
      {input('cycleLength', 'Days from one period to the next', 15, 60)}
      {input('periodLength', 'Days a period lasts', 1, 12)}
    </FormSheet>
  );
};

const Cycle = () => {
  const api = useCycle();
  const old = useFirestore('ramadanPeriodHistory'); // periods logged in the retired tracker
  const [log, setLog] = useState(undefined);
  const [usual, setUsual] = useState(false);
  const s = api.summary;
  const phase = PHASES[s.phase];
  const history = [...api.documents].sort((a, b) => b.start.localeCompare(a.start));
  const importable = old.documents.filter((p) => !p._deleted && p.startDate)
    .filter((p, i, all) => all.findIndex((q) => q.startDate === p.startDate) === i);

  const startToday = () => attempt(() => api.addDocument({ start: today(), end: null }));
  const endToday = () => attempt(() => api.updateDocument(s.last.id, { end: today() }));
  const bringOver = () => attempt(() => Promise.all(importable.map((p) => api.addDocument({ start: p.startDate, end: p.endDate || null }))));

  return (
    <>
      <p className="hand text-muted mb-2">Predictions come from what you log</p>
      <section className="index p-4">
        <p className="font-display font-semibold text-xl">{headline(s)}</p>
        {s.last && (
          <>
            <p className="meta mt-1">Day {s.day}. Next start around <span className="bg-blush text-ink font-semibold rounded px-1.5">{nice(s.nextStart, { day: 'numeric', month: 'long' })}</span></p>
            {s.day <= s.cycleLength && (
              <div className="boxes" aria-hidden="true">
                {Array.from({ length: s.cycleLength }, (_, n) => (
                  <i key={n} className={`${n < s.periodLength ? 'done' : ''} ${n === s.day - 1 ? '!bg-blush ring-2 ring-ink' : ''}`} />
                ))}
              </div>
            )}
          </>
        )}
        <div className="flex flex-wrap gap-2 mt-4">
          {s.last && !s.last.end && s.day > 1 && s.day <= 12
            ? <button type="button" className="btn" onClick={endToday}>It ended today</button>
            : !s.onPeriod && <button type="button" className="btn" onClick={startToday}>It started today</button>}
          <button type="button" className="btn-quiet" onClick={() => setLog(null)}>Log another day</button>
        </div>
      </section>

      {phase && (
        <>
          <h2 className="label">{phase.name}</h2>
          <p className="meta">{phase.feel}</p>
          <ul className="sticky-note yellow mt-4 hand space-y-1">{phase.tips.map((t) => <li key={t}>{t}</li>)}</ul>
          <p className="meta mt-3">Estimates only. Everyone is different, and this is not for contraception or medical decisions.</p>
        </>
      )}

      <section>
        <h2 className="label">History</h2>
        <div className="flex justify-end mb-2">
          <button type="button" className="btn-quiet" onClick={() => setUsual(true)}>Usual lengths</button>
        </div>
        <p className="meta mb-3">
          Cycle {s.cycleLength} days, period {s.periodLength} days{s.basedOn ? `, from the last ${s.basedOn} ${s.basedOn === 1 ? 'cycle' : 'cycles'}` : ', using the usual lengths'}.
          {s.spread > 7 && ' Recent cycles have varied a lot, so treat the date loosely.'}
        </p>
        <div className="grid gap-2">
          {history.map((l) => (
            <button type="button" key={l.id} className="index flex justify-between items-center p-3 text-left" onClick={() => setLog(l)}>
              <span className="flex items-center gap-2"><i className="w-3 h-3 rounded-sm bg-berry" />{nice(l.start)}</span>
              <span className="meta">{l.end ? `${daysBetween(l.start, l.end) + 1} days` : 'no end date'}</span>
            </button>
          ))}
        </div>
        {!history.length && !api.loading && (
          <Empty>
            Log the last period to get a prediction.
            {importable.length > 0 && <button type="button" className="btn-quiet mt-3 block mx-auto" onClick={bringOver}>Bring over {importable.length} logged earlier</button>}
          </Empty>
        )}
      </section>
      {log !== undefined && <LogForm item={log} api={api} onClose={() => setLog(undefined)} />}
      {usual && <UsualForm settings={api.settings} onClose={() => setUsual(false)} />}
    </>
  );
};

export default Cycle;
