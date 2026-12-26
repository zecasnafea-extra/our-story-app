import React, { useEffect, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { useFirestore } from '../../hooks/useFirestore';
import { PHASES, phaseOfDay, startFromPhase, summarize } from '../../lib/cycle';
import { addDays, daysBetween, nice, today } from '../../lib/dates';
import { people } from '../../lib/people';
import { useAuth } from '../../contexts/AuthContext';
import { Chips, Empty, Field, FormSheet, attempt } from '../ui';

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

const COLOURS = { period: '#9B2342', follicular: '#F9C9D2', ovulation: '#E3AE4A', luteal: '#D98A97' };

const point = (r, turn) => [100 + r * Math.sin(turn * 2 * Math.PI), 100 - r * Math.cos(turn * 2 * Math.PI)];
const slice = (from, to, outer, inner) => {
  const big = to - from > 0.5 ? 1 : 0;
  return `M${point(outer, from)} A${outer} ${outer} 0 ${big} 1 ${point(outer, to)} L${point(inner, to)} A${inner} ${inner} 0 ${big} 0 ${point(inner, from)} Z`;
};

// One slice per day, clockwise from the top. Days still ahead are paler.
export const Wheel = ({ summary: s, selected, onSelect, size = 290, children }) => {
  const length = s.cycleLength;
  const todayDay = s.last ? Math.min(s.day, length) : 0;
  return (
    <div className="relative mx-auto" style={{ width: size, maxWidth: '100%' }}>
      <svg viewBox="0 0 200 200" className="wheel w-full block">
        {Array.from({ length }, (_, i) => {
          const day = i + 1;
          const phase = phaseOfDay(day, length, s.periodLength);
          const on = day === selected;
          return (
            <path key={day} d={slice((i + 0.06) / length, (i + 0.94) / length, on ? 99 : 95, 70)}
              fill={COLOURS[phase] || COLOURS.luteal} opacity={!s.last ? 0.3 : day <= todayDay || on ? 1 : 0.5}
              stroke={on ? '#2B2622' : 'none'} strokeWidth="1.5"
              {...(onSelect && s.last ? {
                role: 'button', tabIndex: 0, 'aria-label': `Day ${day}, ${PHASES[phase].name}`,
                onClick: () => onSelect(day),
                onKeyDown: (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect(day)),
              } : {})} />
          );
        })}
        {s.last && (() => {
          const [x, y] = point(62, (todayDay - 0.5) / length);
          return <circle cx={x} cy={y} r="4" fill="#2B2622" />;
        })()}
      </svg>
      {children && <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-[22%]">{children}</div>}
    </div>
  );
};

// Start from whatever you know: the phase she is in, on any day.
const PhaseForm = ({ onClose, api }) => {
  const [form, setForm] = useState({ date: today(), phase: 'follicular', part: 'middle' });
  const { cycleLength, periodLength } = api.summary;
  const start = form.date ? startFromPhase(form.date, form.phase, form.part, cycleLength, periodLength) : '';
  const save = () => {
    const near = api.documents.find((l) => Math.abs(daysBetween(l.start, start)) < 15);
    if (!near) return api.addDocument({ start, end: null, estimated: true });
    if (!window.confirm(`This moves the period logged on ${nice(near.start)} to ${nice(start)}. Continue?`)) return Promise.resolve();
    const end = near.end && near.end >= start && daysBetween(start, near.end) < 12 ? near.end : null;
    return api.updateDocument(near.id, { start, end, estimated: true });
  };
  return (
    <FormSheet title="Set by phase" onClose={onClose} onSave={save}>
      <Field label="On this day"><input className="input" type="date" required max={today()} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
      <Chips value={form.phase} onChange={(phase) => setForm({ ...form, phase })}
        options={['period', 'follicular', 'ovulation', 'luteal'].map((id) => [id, PHASES[id].name.replace(' window', '')])} />
      <Chips value={form.part} onChange={(part) => setForm({ ...form, part })} options={[['start', 'Just started'], ['middle', 'Halfway'], ['end', 'Nearly over']]} />
      {start && <p className="hand">That puts the start of this cycle around {nice(start, { day: 'numeric', month: 'long' })}.</p>}
    </FormSheet>
  );
};

const LogForm = ({ item, onClose, api }) => {
  const [form, setForm] = useState({ start: today(), end: '', ...item });
  const save = () => {
    const data = { start: form.start, end: form.end || null, estimated: false };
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
  const [byPhase, setByPhase] = useState(false);
  const [picked, setPicked] = useState(null);
  const { partner, isZeyad } = people(useAuth().currentUser);
  const s = api.summary;
  const todayDay = s.last ? Math.min(s.day, s.cycleLength) : 0;
  const shownDay = picked || todayDay;
  const shownKey = s.last ? (picked && picked !== todayDay ? phaseOfDay(picked, s.cycleLength, s.periodLength) : s.phase) : null;
  const phase = PHASES[shownKey];
  const history = [...api.documents].sort((a, b) => b.start.localeCompare(a.start));
  const importable = old.documents.filter((p) => !p._deleted && p.startDate)
    .filter((p, i, all) => all.findIndex((q) => q.startDate === p.startDate) === i);

  const startToday = () => attempt(() => api.addDocument({ start: today(), end: null }));
  const endToday = () => attempt(() => api.updateDocument(s.last.id, { end: today() }));
  const bringOver = () => attempt(() => Promise.all(importable.map((p) => api.addDocument({ start: p.startDate, end: p.endDate || null }))));

  return (
    <>
      <p className="hand text-muted mb-2">Predictions come from what you log</p>
      <Wheel summary={s} selected={shownDay} onSelect={(d) => setPicked(d)}>
        {s.last ? (
          <>
            <span className="meta">{picked && picked !== todayDay ? nice(addDays(s.last.start, picked - 1), { weekday: 'short', day: 'numeric', month: 'short' }) : 'Today'}</span>
            <span className="font-display font-semibold text-4xl leading-none my-1">Day {picked || s.day}</span>
            <span className="hand">{phase?.name}</span>
          </>
        ) : <span className="hand">Nothing logged yet</span>}
      </Wheel>
      <div className="legend mt-2">
        {Object.entries(COLOURS).map(([id, c]) => <span key={id}><i style={{ background: c }} />{PHASES[id].name.replace(' window', '')}</span>)}
      </div>
      {s.last && <p className="meta text-center mt-1">Tap any day on the wheel to look ahead or back.</p>}

      <section className="index p-4 mt-3">
        <p className="font-display font-semibold text-xl">{headline(s)}</p>
        {s.last && (
          <p className="meta mt-1">
            Next start around <span className="bg-blush text-ink font-semibold rounded px-1.5">{nice(s.nextStart, { day: 'numeric', month: 'long' })}</span>
            {s.last.estimated && ' This is based on a phase you set, so treat it loosely.'}
          </p>
        )}
        <div className="flex flex-wrap gap-2 mt-3">
          {s.last && !s.last.end && !s.last.estimated && s.day > 1 && s.day <= 12
            ? <button type="button" className="btn" onClick={endToday}>It ended today</button>
            : !s.onPeriod && <button type="button" className="btn" onClick={startToday}>It started today</button>}
          <button type="button" className="btn-quiet !min-h-[44px]" onClick={() => setByPhase(true)}>Set by phase</button>
          <button type="button" className="btn-quiet !min-h-[44px]" onClick={() => setLog(null)}>Log a date</button>
        </div>
      </section>

      {phase && (
        <>
          <h2 className="label">{phase.name}</h2>
          {isZeyad && <p className="meta font-semibold">How to be there for {partner}</p>}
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
              <span className="meta">{l.estimated ? 'set by phase' : l.end ? `${daysBetween(l.start, l.end) + 1} days` : 'no end date'}</span>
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
      {byPhase && <PhaseForm api={api} onClose={() => { setByPhase(false); setPicked(null); }} />}
      {log !== undefined && <LogForm item={log} api={api} onClose={() => setLog(undefined)} />}
      {usual && <UsualForm settings={api.settings} onClose={() => setUsual(false)} />}
    </>
  );
};

export default Cycle;
