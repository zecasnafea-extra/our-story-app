import { addDays, daysBetween } from './dates.js';

const average = (list) => Math.round(list.reduce((a, b) => a + b, 0) / list.length);

// logs: [{ start: 'YYYY-MM-DD', end: 'YYYY-MM-DD' | null }]
export const summarize = (logs, settings, todayStr) => {
  const sorted = [...logs].filter((l) => l.start && l.start <= todayStr).sort((a, b) => a.start.localeCompare(b.start));
  const gaps = sorted.slice(1)
    .map((l, i) => (l.estimated || sorted[i].estimated ? 0 : daysBetween(sorted[i].start, l.start)))
    .filter((g) => g >= 15 && g <= 60) // ignore missed logs and double entries
    .slice(-6);
  const lengths = sorted.filter((l) => l.end).map((l) => daysBetween(l.start, l.end) + 1)
    .filter((n) => n >= 1 && n <= 12).slice(-6);

  const cycleLength = gaps.length ? average(gaps) : settings?.cycleLength || 28;
  const periodLength = lengths.length ? average(lengths) : settings?.periodLength || 5;
  const last = sorted[sorted.length - 1];
  if (!last) return { cycleLength, periodLength, last: null };

  const day = daysBetween(last.start, todayStr) + 1;
  const nextStart = addDays(last.start, cycleLength);
  const ovulation = Math.max(periodLength + 3, cycleLength - 13);
  const onPeriod = last.end ? todayStr <= last.end : day <= periodLength;

  let phase = 'luteal';
  if (onPeriod) phase = 'period';
  else if (day < ovulation - 1) phase = 'follicular';
  else if (day <= ovulation + 1) phase = 'ovulation';
  if (day > cycleLength + 1 && !onPeriod) phase = 'late';

  return {
    cycleLength, periodLength, last, day, phase, onPeriod, nextStart,
    daysToNext: daysBetween(todayStr, nextStart),
    basedOn: gaps.length,
    spread: gaps.length > 1 ? Math.max(...gaps) - Math.min(...gaps) : 0,
  };
};

export const PHASES = {
  period: { name: 'Period', feel: 'Energy is often lower and cramps are common.', tips: ['Keep plans light and cozy', 'Bring a warm drink or a favourite snack', 'Ask what would help instead of guessing'] },
  follicular: { name: 'Follicular', feel: 'Energy often climbs back up around now.', tips: ['A good time to plan something new', 'Pick an outdoor date idea', 'Back whatever she is working on'] },
  ovulation: { name: 'Ovulation window', feel: 'Many people feel more social and confident.', tips: ['Plan a date night', 'Tell her something you love about her', 'Say yes to going out'] },
  luteal: { name: 'Luteal', feel: 'Energy can dip and things may feel heavier.', tips: ['Be patient and gentle', 'Keep a relaxed evening free', 'Listen before suggesting fixes'] },
  late: { name: 'Later than expected', feel: 'The predicted start has passed. Cycles often shift.', tips: ['Log the period when it starts', 'Check in kindly, without pressure'] },
};

export const ovulationDay = (cycleLength, periodLength) => Math.max(periodLength + 3, cycleLength - 13);

// First and last cycle day of each phase.
export const phaseRanges = (cycleLength, periodLength) => {
  const o = ovulationDay(cycleLength, periodLength);
  return {
    period: [1, periodLength],
    follicular: [periodLength + 1, Math.max(periodLength + 1, o - 2)],
    ovulation: [o - 1, o + 1],
    luteal: [Math.min(cycleLength, o + 2), cycleLength],
  };
};

export const phaseOfDay = (day, cycleLength, periodLength) =>
  Object.entries(phaseRanges(cycleLength, periodLength)).find(([, [a, b]]) => day >= a && day <= b)?.[0] || 'late';

// "She is in this phase on this date" turned into the day the cycle started.
export const startFromPhase = (dateStr, phase, part, cycleLength, periodLength) => {
  const [a, b] = phaseRanges(cycleLength, periodLength)[phase];
  const day = part === 'start' ? a : part === 'end' ? b : Math.round((a + b) / 2);
  return addDays(dateStr, 1 - day);
};
