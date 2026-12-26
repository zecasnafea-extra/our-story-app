// Dates are stored as 'YYYY-MM-DD'. Always read them as local days, never UTC.
export const START = '2025-12-09';
const DAY = 86400000;

export const parseDay = (s) => {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const toDay = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const today = () => toDay(new Date());
export const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / DAY);
export const addDays = (s, n) => {
  const d = parseDay(s);
  d.setDate(d.getDate() + n);
  return toDay(d);
};
export const nice = (s, opts = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  s ? parseDay(s).toLocaleDateString('en-GB', opts) : '';
export const until = (s) => {
  const n = daysBetween(today(), s);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  return `In ${n} days`;
};
// Next time a yearly date comes around (today counts).
export const nextYearly = (s) => {
  const base = parseDay(s);
  const now = parseDay(today());
  const d = new Date(now.getFullYear(), base.getMonth(), base.getDate());
  if (d < now) d.setFullYear(d.getFullYear() + 1);
  return toDay(d);
};
export const nextMilestones = () => {
  const together = daysBetween(START, today());
  const nextHundred = Math.max(100, Math.ceil(together / 100) * 100);
  const anniversary = nextYearly(START);
  const years = parseDay(anniversary).getFullYear() - parseDay(START).getFullYear();
  return [
    { id: 'auto-hundred', title: `${nextHundred} days together`, date: addDays(START, nextHundred) },
    { id: 'auto-year', title: `${years} year anniversary`, date: anniversary },
  ].filter((m) => years > 0 || m.id !== 'auto-year');
};
