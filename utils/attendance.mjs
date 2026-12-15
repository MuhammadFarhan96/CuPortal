import { dayKey, percent, validDay } from './academic.mjs';

export const DEFAULT_TEACHING_WEEKS = 16;
export const MAX_TEACHING_WEEKS = 32;
export const MAX_DAILY_LECTURES = 20;

export const attendanceLabels = {
  present: 'Present',
  absent: 'Absent',
  leave: 'Leave',
  cancelled: 'Cancelled',
  notMarked: 'Not Marked',
};
export const attendanceOptions = Object.entries(attendanceLabels).map(([value, label]) => ({ value, label }));
export const partLabel = (part) => part === 'lab' ? 'Lab' : 'Theory';

const addDays = (day, days) => new Date(Date.parse(day + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10);

export function teachingWeeks(semester) {
  if (!validDay(semester?.start)) return [];
  const count = semester.weeks ?? DEFAULT_TEACHING_WEEKS;
  if (!Number.isInteger(count) || count < 1 || count > MAX_TEACHING_WEEKS) return [];
  return Array.from({ length: count }, (_, index) => ({
    number: index + 1, start: addDays(semester.start, index * 7), end: addDays(semester.start, index * 7 + 6),
  }));
}

export function lectureId(day, part, slot) {
  return day + '_' + part + (slot === 1 ? '' : '_' + slot);
}

export function attendanceSummary(rows, today = dayKey()) {
  const totals = { conducted: 0, attended: 0, missed: 0, leave: 0 };
  for (const { day, status } of rows) {
    if (day > today) continue;
    if (status === 'present') totals.attended += 1;
    if (status === 'absent') totals.missed += 1;
    if (status === 'leave') totals.leave += 1;
  }
  totals.conducted = rows.filter(({ day, status, state }) => day <= today && status !== 'cancelled' &&
    (state === 'conducted' || ['present','absent','leave'].includes(status))).length;
  return { ...totals, rate: percent(totals.attended, totals.attended + totals.missed) };
}

export function attendanceHistory(sessions, records, today = dayKey()) {
  const marks = new Map(records.map((row) => [row.id, row]));
  const entries = new Map(records.map((row) => [row.id, { ...row, slot: row.slot ?? 1 }]));
  for (const session of sessions) {
    entries.set(session.id, {
      ...marks.get(session.id), ...session, status: session.state === 'cancelled' ? 'cancelled' : marks.get(session.id)?.status ?? 'notMarked',
    });
  }
  return Array.from(entries.values(), (row) => ({ ...row, status: row.day > today ? 'notMarked' : row.status }))
    .sort((a, b) => a.day.localeCompare(b.day) || (a.part || '').localeCompare(b.part || '') || a.slot - b.slot);
}

export function groupAttendance(weeks, rows) {
  const groups = weeks.map((week) => ({ ...week, rows: [] }));
  const outside = [];
  for (const row of rows) {
    const week = groups.find(({ start, end }) => row.day >= start && row.day <= end);
    (week ? week.rows : outside).push(row);
  }
  return { groups, outside };
}
