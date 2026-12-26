import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Heart, Plus, X } from 'lucide-react';

// Run a write and tell the person if it fails.
export const attempt = async (action) => {
  try { await action(); return true; }
  catch (error) {
    console.error(error);
    alert('That did not save. Check your connection and try again.');
    return false;
  }
};

export const Sheet = ({ title, onClose, children }) => {
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [onClose]);
  return createPortal(
    <div className="sheet-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="handle" aria-hidden="true" />
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display font-semibold text-xl">{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} strokeWidth={1.6} /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
};

// A form in a sheet: handles the busy state and closes once saved.
export const FormSheet = ({ title, onClose, onSave, saveLabel = 'Save', onDelete, children }) => {
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    if (await attempt(onSave)) onClose();
    else setBusy(false);
  };
  const remove = async () => {
    if (window.confirm('Delete this for both of you?') && (await attempt(onDelete))) onClose();
  };
  return (
    <Sheet title={title} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {children}
        <button className="btn w-full" disabled={busy}>{busy ? 'Saving' : saveLabel}</button>
        <div className="flex justify-between">
          <button type="button" className="text-link" onClick={onClose}>Cancel</button>
          {onDelete && <button type="button" className="text-link !text-berry" onClick={remove}>Delete</button>}
        </div>
      </form>
    </Sheet>
  );
};

export const Field = ({ label, children }) => (
  <label className="block"><span className="block meta mb-1">{label}</span>{children}</label>
);

export const Chips = ({ options, value, onChange }) => (
  <div className="chips">
    {options.map(([id, label]) => (
      <button type="button" key={id} className="chip" aria-pressed={value === id} onClick={() => onChange(id)}>{label}</button>
    ))}
  </div>
);

export const Hearts = ({ value = 0, onChange, size = 13 }) => (
  <span className="inline-flex gap-0.5 text-berry" aria-label={`${value} out of 5`}>
    {[1, 2, 3, 4, 5].filter((n) => onChange || n <= value).map((n) => {
      const icon = <Heart size={size} strokeWidth={1.6} fill={n <= value ? 'currentColor' : 'none'} />;
      return onChange
        ? <button type="button" key={n} className="p-1.5" aria-label={`${n} hearts`} onClick={() => onChange(n === value ? 0 : n)}>{icon}</button>
        : <span key={n}>{icon}</span>;
    })}
  </span>
);

// Puts a page's main buttons in the header, next to the bell.
export const HeaderActions = ({ children }) => {
  const [slot, setSlot] = useState(null);
  useEffect(() => setSlot(document.getElementById('header-actions')), []);
  return slot ? createPortal(children, slot) : null;
};

export const AddButton = ({ label, onClick }) => (
  <button type="button" className="btn-blush" onClick={onClick}><Plus size={15} />{label}</button>
);

export const Empty = ({ children, action, onAction }) => (
  <div className="text-center py-10 px-4">
    <p className="hand text-muted">{children}</p>
    {action && <button type="button" className="btn-blush mt-3" onClick={onAction}>{action}</button>}
  </div>
);

// Small notices and celebrations, fired from anywhere.
export const toast = (message, undo) => window.dispatchEvent(new CustomEvent('toast', { detail: { message, undo } }));
export const celebrate = () => window.dispatchEvent(new Event('celebrate'));

export const Effects = () => {
  const [note, setNote] = useState(null);
  const [burst, setBurst] = useState(0);
  useEffect(() => {
    const show = (e) => setNote({ ...e.detail, id: Date.now() });
    const party = () => setBurst(Date.now());
    window.addEventListener('toast', show);
    window.addEventListener('celebrate', party);
    return () => { window.removeEventListener('toast', show); window.removeEventListener('celebrate', party); };
  }, []);
  useEffect(() => {
    if (!note) return undefined;
    const t = setTimeout(() => setNote(null), 6000);
    return () => clearTimeout(t);
  }, [note]);
  useEffect(() => {
    if (!burst) return undefined;
    const t = setTimeout(() => setBurst(0), 1800);
    return () => clearTimeout(t);
  }, [burst]);
  return createPortal(
    <>
      <div role="status" className="toast-slot">
        {note && (
          <div className="toast">
            <span className="min-w-0 truncate">{note.message}</span>
            {note.undo && <button type="button" className="btn-blush" onClick={() => { attempt(note.undo); setNote(null); }}>Undo</button>}
          </div>
        )}
      </div>
      {burst > 0 && (
        <div key={burst} className="burst" aria-hidden="true">
          {Array.from({ length: 18 }, (_, i) => (
            <Heart key={i} size={12 + (i % 3) * 6} fill="currentColor" style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 6) * 0.08}s` }} />
          ))}
        </div>
      )}
    </>,
    document.body,
  );
};
