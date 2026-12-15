import React, { useState } from 'react';
import { Button, Card, Chips, ErrorText, Feedback, Message } from '../../components/ui';
import { choice, Editor, field, options } from '../../components/Workbench';
import { WeeklyAttendance } from '../../components/WeeklyAttendance';
import { useResource } from '../../hooks/useResource';
import { readList, readRecord, saveAudited } from '../../services/records';
import { weeklyStaffRecords } from '../../services/attendance';
import { dayKey, validDay } from '../../utils/academic.mjs';
import { attendanceOptions, teachingWeeks } from '../../utils/attendance.mjs';

export function StaffAttendanceHistory({ teacher, admin = false }) {
  const [semesterId, setSemester] = useState('');
  const [view, setView] = useState('staff');
  const [edit, setEdit] = useState(null);
  const semesters = useResource(() => readList('semesters'), 'staff-calendar');
  const policy = useResource(() => readRecord('policies/default'), 'staff-attendance-policy', null);
  const today = dayKey();
  const ordered = [...semesters.data].sort((a,b) => b.start.localeCompare(a.start));
  const semester = ordered.find((entry) => entry.id === semesterId) ??
    ordered.find((entry) => entry.start <= today && teachingWeeks(entry).at(-1)?.end >= today) ?? ordered[0];
  const weeks = teachingWeeks(semester);
  const resource = useResource(() => view === 'staff' || semester
    ? weeklyStaffRecords(teacher, semester?.id, view) : [], [teacher.id, semester?.id, view].join(':'));
  const rows = view === 'staff' && weeks.length
    ? resource.data.filter((row) => row.day >= weeks[0].start && row.day <= weeks.at(-1).end) : resource.data;
  return <>
    <Card>
      <Chips label="Semester" items={options(ordered)} value={semester?.id} onChange={setSemester} />
      <Chips label="Attendance type" items={[{ value:'staff',label:'Staff days' },{ value:'lectures',label:'Teaching lectures' }]}
        value={view} onChange={setView} />
      {admin && view === 'staff' && <Button title="Mark staff day" icon="add"
        onPress={() => setEdit({ day:today,status:'notMarked',note:'' })} />}
      <Button title="Refresh attendance" variant="ghost" icon="refresh-outline" onPress={() => { resource.refresh(); semesters.refresh(); policy.refresh(); }} />
      <ErrorText value={semesters.error?.message || policy.error?.message} />
    </Card>
    <Feedback resource={resource} />
    {!semester && !semesters.loading && <Message title="No semester calendar" description="Configure a semester for week-by-week attendance." />}
    {!resource.loading && !resource.error && <WeeklyAttendance key={semester?.id + ':' + view} weeks={weeks} rows={rows}
      threshold={policy.data?.attendance} parts={view === 'lectures' ? ['theory','lab'] : undefined}
      unit={view === 'lectures' ? 'Lecture' : 'Staff day'} editDay={admin && view === 'staff' ? setEdit : undefined} />}
    {edit && <Editor title="Staff attendance" initial={edit}
      fields={[field('day','Date',{ placeholder:'YYYY-MM-DD' }),choice('status','Attendance',attendanceOptions),
        field('note','Remarks',{ multiline:true,maxLength:500 })]}
      onClose={() => { setEdit(null); resource.refresh(); }}
      onSave={async ({ id, day, status, note }) => {
        if (!validDay(day) || (id && day !== id)) throw new Error('Enter a valid date. Add a staff day to change the date.');
        if (day > today && status !== 'notMarked') throw new Error('Future attendance must be Not Marked.');
        await saveAudited('users/' + teacher.id + '/teacherAttendance/' + day, { day,status,note:(note || '').trim() });
      }} />}
  </>;
}
