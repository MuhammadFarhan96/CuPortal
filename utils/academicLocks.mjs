export const lockRangeSlots = ['1', '2', '3', '4'];
export const emptyDateRange = { start: '0001-01-01', end: '0001-01-01', active: false };

export function savedDateRanges(lock) {
  if (!lock) return [];
  return lockRangeSlots.flatMap((slot) => {
    const entry = slot === '1' ? lock : lock.ranges?.[slot];
    if (!entry || entry.start === emptyDateRange.start) return [];
    return [{ slot, start: entry.start, end: entry.end, active: entry.active }];
  });
}

export function overlappingDateRange(lock, slot, proposed) {
  if (!proposed?.active) return undefined;
  return savedDateRanges(lock).find((current) => current.slot !== slot && current.active &&
    proposed.start <= current.end && proposed.end >= current.start);
}

export function isDateRangeLocked(lock, day) {
  return savedDateRanges(lock).some(({ active, start, end }) => active && day >= start && day <= end);
}
