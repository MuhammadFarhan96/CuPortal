import { assessmentItems } from '../models/portal.mjs';
import { percent } from './academic.mjs';

const layout = {
  theory: [
    ['quizzes', 'Quizzes', ['quiz']],
    ['theoryAssignments', 'Theory Assignments', ['assignment']],
    ['theoryExams', 'Theory Examinations', ['midterm', 'final']],
  ],
  lab: [
    ['labAssignments', 'Lab Assignments', ['labAssignment']],
    ['labExams', 'Lab Examinations', ['labMidterm', 'labFinal']],
  ],
};

export function assessmentSections(part) {
  return (layout[part] || []).map(([id, title, groups]) => ({
    id, title, items: assessmentItems.filter((item) => groups.includes(item.group)),
  }));
}

export function markTotals(items, marks) {
  const total = { obtained:0, maximum:0, published:0 };
  for (const item of items) {
    const mark = marks.get(item.id);
    if (!Number.isFinite(mark?.obtained) || !Number.isFinite(mark?.maximum) || mark.maximum <= 0) continue;
    total.obtained += mark.obtained;
    total.maximum += mark.maximum;
    total.published += 1;
  }
  return { ...total, percentage:percent(total.obtained,total.maximum) };
}
