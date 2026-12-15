import React, { useState } from 'react';
import { Button, Card, Chips, Copy, ErrorText, Feedback, Field, Heading, Page } from '../../components/ui';
import { choice, field, options, Workbench } from '../../components/Workbench';
import { useAction } from '../../hooks/useAction';
import { useResource } from '../../hooks/useResource';
import { AcademicPolicy } from '../../models/portal.mjs';
import { newId, readList, readRecord, saveAudited } from '../../services/records';
import { gpa, numberValue } from '../../utils/academic.mjs';

const decimals = { keyboardType: 'decimal-pad' };
const schemes = {
  theory: ['quiz','assignment','midterm','final'],
  lab: ['quiz','assignment','midterm','final','labAssignment','labMidterm','labFinal'],
};
const fallback = { attendance: '', weights: {}, grades: [] };
const lineSeparated = (input) => String(input || '').split('\n').map((line) => line.trim()).filter(Boolean);

function parseGrades(input) {
  const grades = lineSeparated(input).map((line) => {
    const [minimum, label, points, extra] = line.split(',').map((value) => value.trim());
    if (extra !== undefined || !label || label.length > 10) throw new Error('Use minimum %, letter, grade points on each line.');
    return { minimum: numberValue(minimum ?? '', 'Minimum score', 0, 100),
      label, points: numberValue(points ?? '', 'Grade points', 0, 4) };
  });
  const distinct = new Set(grades.map((row) => row.minimum));
  if (!distinct.has(0) || distinct.size !== grades.length || grades.length > 20) {
    throw new Error('Include a grade at 0%, with unique score thresholds and up to 20 grades.');
  }
  return grades;
}

export function Policy() {
  const resource = useResource(() => readRecord('policies/default'), 'policy', null);
  return <Page refresh={resource.refresh} refreshing={resource.loading}>
    <Heading title="Grading policy" description="Use department-approved thresholds and assessment weights." />
    <Feedback resource={resource} />
    {!resource.loading && !resource.error && <PolicyEditor key={JSON.stringify(resource.data)} value={resource.data || fallback} onSaved={resource.refresh} />}
  </Page>;
}

function PolicyEditor({ value, onSaved }) {
  const [attendance, setAttendance] = useState(String(value.attendance));
  const [weights, setWeights] = useState(value.weights);
  const [grades, setGrades] = useState(value.grades.map((row) => [row.minimum,row.label,row.points].join(', ')).join('\n'));
  const action = useAction();
  return <Card>
    <Field label="Minimum student attendance (%)" value={attendance} onChangeText={setAttendance} {...decimals} />
    {Object.entries(schemes).map(([type, groups]) => <Card key={type}>
      <Copy variant="section">{type === 'lab' ? 'Courses with a lab' : 'Theory-only courses'}</Copy>
      {groups.map((group) => <Field key={group} label={group + ' (%)'} value={String(weights[type]?.[group] ?? '')} {...decimals}
        onChangeText={(amount) => setWeights((current) => ({ ...current, [type]: { ...current[type], [group]: amount } }))} />)}
    </Card>)}
    <Field label="Grade bands · minimum %, letter, grade points" value={grades} onChangeText={setGrades} multiline />
    <ErrorText value={action.error} />
    <Button title="Save policy" busy={action.busy} onPress={() => action.run(async () => {
      const checked = Object.fromEntries(Object.entries(schemes).map(([type, groups]) => {
        const entries = groups.map((group) => [group, numberValue(weights[type]?.[group] ?? '', group, 0, 100)]);
        if (Math.abs(entries.reduce((sum, [, amount]) => sum + amount, 0) - 100) > 0.001) {
          throw new Error('The ' + type + ' weights must total 100%.');
        }
        return [type, Object.fromEntries(entries)];
      }));
      await saveAudited('policies/default', { attendance: numberValue(attendance,'Attendance threshold',0,100), weights: checked, grades: parseGrades(grades) });
    }, onSaved)} />
  </Card>;
}

export function ResultsAdmin() {
  const [student, setStudent] = useState('');
  const students = useResource(() => readList('users',[['role','==','student']]), 'results.students');
  const policy = useResource(() => readRecord('policies/default'), 'results.policy', null);
  const prefix = 'users/' + student + '/results';
  return <Workbench key={student} title="Semester results" description="Prepare or publish individual semester result cards."
    load={async () => student ? (await readList(prefix)).map((row) => ({ ...row, entries: row.courses
      .map((item) => [item.code,item.title,item.credits,item.score].join(', ')).join('\n') })) : []}
    fields={[field('semester','Semester name'), field('entries','Course entries · code, title, credits, score %',{ multiline: true }),
      choice('published','Visibility',[{ value: 'no', label: 'Draft' },{ value: 'yes', label: 'Published' }])]}
    initial={{ published: 'no' }} titleFor={(row) => row.semester}
    detailFor={(row) => 'Semester GPA ' + (gpa(row.courses)?.toFixed(2) || '—')}
    statusFor={(row) => row.published ? 'Published' : 'Draft'} save={student && (async (values) => {
      const semester = values.semester?.trim();
      if (!semester || !policy.data?.grades?.length) throw new Error('Enter a semester and configure the grading policy.');
      const rubric = new AcademicPolicy(policy.data);
      const courses = lineSeparated(values.entries).map((line) => {
        const [code,title,credits,score,extra] = line.split(',').map((value) => value.trim());
        if (!code || !title || extra !== undefined) throw new Error('Use code, title, credits, score % for every course.');
        const percentage = numberValue(score ?? '', 'Course score', 0, 100);
        const grade = rubric.gradeFor(percentage);
        return { code, title, credits: numberValue(credits ?? '', 'Credit hours', 1, 12), score: percentage, grade: grade.label, points: grade.points };
      });
      if (!courses.length || courses.length > 20 || new Set(courses.map((row) => row.code)).size !== courses.length) {
        throw new Error('Enter between one and 20 unique courses.');
      }
      await saveAudited(prefix + '/' + (values.id || newId(prefix)), { semester, courses, published: values.published === true || values.published === 'yes' });
    })} remove={student && ((row) => saveAudited(prefix + '/' + row.id,null))}>
    <Chips label="Student" items={options(students.data)} value={student} onChange={setStudent} /><Feedback resource={students} />
    <ErrorText value={policy.error?.message} />
  </Workbench>;
}
