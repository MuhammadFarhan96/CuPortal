export const roles = {
  student: { label: 'Student', description: 'Classes, assignments and results', icon: 'school-outline', tint: '#285AE6' },
  faculty: { label: 'Faculty', description: 'Teaching, attendance and assessments', icon: 'people-outline', tint: '#007F74' },
  departmentHead: { label: 'Department Head', description: 'Faculty attendance and leave requests', icon: 'business-outline', tint: '#7445C3' },
  exam: { label: 'Exam Department', description: 'Examination scheduling and publication', icon: 'calendar-outline', tint: '#A85509' },
  admin: { label: 'Administrator', description: 'Accounts, academics and oversight', icon: 'shield-checkmark-outline', tint: '#284D87' },
};

export const isStudentEmail = (email) => /^[^@\s]+@cuiatk\.edu\.pk$/i.test(email.trim());
export const validEmail = (email) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim());

export function authorize(user, record, demoAccessRole = null) {
  return Boolean((demoAccessRole ? demoAccessRole === record?.role : user?.emailVerified) &&
    record?.active === true && roles[record.role]
    && user.email?.toLowerCase() === record.email
    && (record.role !== 'student' || (isStudentEmail(record.email) && record.registration && record.departmentId && record.program)));
}

export const assessmentItems = Object.freeze([
  ...Array.from({ length: 4 }, (_, i) => ({ id: 'quiz' + (i + 1), label: 'Quiz ' + (i + 1), group: 'quiz' })),
  ...Array.from({ length: 4 }, (_, i) => ({ id: 'assignment' + (i + 1), label: 'Assignment ' + (i + 1), group: 'assignment' })),
  { id: 'midterm', label: 'Midterm', group: 'midterm' },
  { id: 'final', label: 'Final term', group: 'final' },
  ...Array.from({ length: 4 }, (_, i) => ({ id: 'labAssignment' + (i + 1), label: 'Lab Assignment ' + (i + 1), group: 'labAssignment', lab: true })),
  { id: 'labMidterm', label: 'Lab Midterm', group: 'labMidterm', lab: true },
  { id: 'labFinal', label: 'Lab Final', group: 'labFinal', lab: true },
]);

export class AcademicPolicy {
  constructor({ attendance = null, weights = {}, grades = [] } = {}) {
    this.attendance = attendance;
    this.weights = weights;
    this.grades = grades;
  }

  gradeFor(score) {
    return [...this.grades].sort((a, b) => b.minimum - a.minimum).find((grade) => score >= grade.minimum);
  }
}
