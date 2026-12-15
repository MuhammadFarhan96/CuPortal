export function dayKey(date = new Date()) {
  const campusTime = new Date(date.getTime() + 5 * 60 * 60 * 1000);
  return campusTime.toISOString().slice(0, 10);
}

export const campusWeekday = (date = new Date()) => new Date(dayKey(date) + 'T00:00:00Z').getUTCDay();

export function validDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00Z');
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
}

export function dateRange(start, end, maximum = 14) {
  if (!validDay(start) || !validDay(end) || end < start) throw new Error('Enter a valid start and end date.');
  const current = new Date(start + 'T12:00:00Z');
  const result = [];
  while (current.toISOString().slice(0, 10) <= end) {
    if (result.length >= maximum) throw new Error('Choose a range of at most ' + maximum + ' days.');
    result.push(current.toISOString().slice(0, 10));
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return result;
}

export const validTime = (value) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
export function campusDeadline(day, time) {
  if (!validDay(day) || !validTime(time)) throw new Error('Enter a valid deadline date and time.');
  return new Date(day + 'T' + time + ':00+05:00');
}

export function examConflicts(paper, papers) {
  return papers.filter((other) => other.id !== paper.id && other.day === paper.day
    && paper.start < other.end && other.start < paper.end
    && (other.sectionId === paper.sectionId || other.teacherId === paper.teacherId
      || other.room.trim().toLowerCase() === paper.room.trim().toLowerCase()));
}

export function percent(value, total) {
  return total > 0 ? Math.round((1000 * value) / total) / 10 : null;
}

export const attendanceRate = (records) => percent(records.filter((row) => row.status === 'present').length,
  records.filter((row) => row.status === 'present' || row.status === 'absent').length);

export function weightedPointsEarned(items, marks, weights) {
  if (!marks.length || !weights) return null;
  const scores = new Map(marks.map((mark) => [mark.id,mark]));
  const total = Object.entries(weights).reduce((points,[group,weight]) => {
    const planned = items.filter((entry) => entry.group === group);
    if (!planned.length) return points;
    const sum = planned.reduce((earned,entry) => {
      const row = scores.get(entry.id);
      return earned + (row?.maximum > 0 ? row.obtained / row.maximum : 0);
    },0);
    return points + weight * sum / planned.length;
  },0);
  return Math.round(total * 10) / 10;
}

export function gpa(rows) {
  const credits = rows.reduce((total, row) => total + row.credits, 0);
  return credits ? Math.round(100 * rows.reduce((sum, row) => sum + row.credits * row.points, 0) / credits) / 100 : null;
}

export function finalNeeded(target, earned, weight, maximum) {
  if (![target, earned, weight, maximum].every(Number.isFinite) || target < 0 || target > 100 ||
    earned < 0 || earned > 100 || weight <= 0 || weight > 100 || maximum <= 0) return null;
  return Math.ceil(Math.max(0, (target - earned) * maximum / weight) * 100) / 100;
}

export function numberValue(value, label, min, max) {
  if (String(value).trim() === '') throw new Error(label + ' is required.');
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    throw new Error(label + ' must be between ' + min + ' and ' + max + '.');
  }
  return number;
}
