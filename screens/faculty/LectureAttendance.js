import React, { useState } from 'react';
import { Button, Card, Chips, Copy, ErrorText, Feedback, Field, Heading, Item, Message } from '../../components/ui';
import { choice, Editor, field } from '../../components/Workbench';
import { AttendanceStatus, WeekPicker, WeeklyAttendance } from '../../components/WeeklyAttendance';
import { useResource } from '../../hooks/useResource';
import { coursePath, personPath, readList, readRecord } from '../../services/records';
import { lectureList, lectureLocked, readOfferingLocks, saveLecture, saveLectureMark, saveTeacherLecture,
  semesterFor, studentAttendance, teacherLecturePath } from '../../services/attendance';
import { dayKey } from '../../utils/academic.mjs';
import { attendanceOptions, partLabel, teachingWeeks } from '../../utils/attendance.mjs';

const partsFor = (offering) => offering.lab ? ['theory', 'lab'] : ['theory'];
const partOption = (value) => ({ value, label: partLabel(value) });
const statusField = choice('status', 'Attendance', attendanceOptions);
const lectureFields = [
  field('day', 'Class date', { placeholder: 'YYYY-MM-DD' }),
  field('slot', 'Lecture number on this date', { keyboardType: 'number-pad' }),
  choice('state', 'Lecture status', [{ value: 'scheduled', label: 'Scheduled' },
    { value: 'conducted', label: 'Conducted' }, { value: 'cancelled', label: 'Cancelled' }]),
];

export function LectureAttendance({ offering, profile }) {
  const [weekNumber, setWeekNumber] = useState(null);
  const [part, setPart] = useState('theory');
  const [selected, setSelected] = useState(null);
  const [lectureEditor, setLectureEditor] = useState(null);
  const [history, setHistory] = useState(null);
  const semester = useResource(() => semesterFor(offering), offering.semesterId, null);
  const lectures = useResource(() => lectureList(offering), offering.id);
  const locks = useResource(() => readOfferingLocks(offering), offering.id);
  const weeks = teachingWeeks(semester.data);
  const today = dayKey();
  const week = weeks.find((entry) => entry.number === weekNumber) ??
    weeks.find((entry) => today >= entry.start && today <= entry.end) ?? weeks[0];
  const weekLectures = week ? lectures.data.filter((row) =>
    row.day >= week.start && row.day <= week.end && row.part === part).sort((a, b) =>
    a.day.localeCompare(b.day) || a.slot - b.slot) : [];
  const session = weekLectures.find((row) => row.id === selected);
  const locked = session && lectureLocked(locks.data, offering.semesterId, week.number, session.day);

  const refresh = () => { semester.refresh(); lectures.refresh(); locks.refresh(); };
  function selectWeek(number) { setWeekNumber(number); setSelected(null); setHistory(null); }
  function selectPart(value) { setPart(value); setSelected(null); setHistory(null); }
  return <>
    <Card>
      <Heading title="Weekly attendance" description={offering.code + ' · ' + offering.section} />
      <Feedback resource={semester} />
      {!semester.loading && !semester.error && !week && <Copy muted>Ask an administrator to configure the semester start and duration.</Copy>}
      {week && <>
        <WeekPicker weeks={weeks} value={week.number} onChange={selectWeek} />
        <Copy variant="small" muted>{week.start} – {week.end}</Copy>
        {offering.lab && <Chips label="Class type" items={partsFor(offering).map(partOption)} value={part} onChange={selectPart} />}
        <Button title="Add lecture" icon="add" variant="subtle" disabled={lectures.loading || Boolean(lectures.error)}
          onPress={() => setLectureEditor({ week, part, values: {
            day: today >= week.start && today <= week.end ? today : week.start, slot: 1, state: 'scheduled',
          } })} />
      </>}
      <Button title="Refresh attendance" icon="refresh-outline" variant="ghost" onPress={refresh} />
      <ErrorText value={lectures.error?.message || locks.error?.message} />
    </Card>
    {week && !lectures.loading && !lectures.error && !weekLectures.length && <Message title="No lectures this week"
      description="Add a lecture with its actual class date. Unrecorded attendance appears as Not Marked." />}
    {weekLectures.length > 0 && <Chips label="Lecture" value={selected} onChange={(id) => { setSelected(id); setHistory(null); }}
      items={weekLectures.map((row) => ({ value: row.id, label: row.day + ' · ' + row.slot }))} />}
    {session && <>
      <Item title={partLabel(session.part) + ' lecture ' + session.slot} detail={session.day}>
        {locked && <Copy muted>Locked by an administrator</Copy>}
        {session.day > today ? <AttendanceStatus value="notMarked" /> :
          session.state === 'cancelled' ? <AttendanceStatus value="cancelled" /> :
            <Copy muted>{session.state === 'conducted' ? 'Conducted' : 'Scheduled'}</Copy>}
        <Button title={session.state === 'cancelled' ? 'Reopen lecture' : 'Edit lecture status'} variant="subtle"
          disabled={Boolean(locked && profile.role !== 'admin')}
          onPress={() => setLectureEditor({ week, part, values: session })} />
      </Item>
      <LectureRoster key={session.id} offering={offering} profile={profile} session={session}
        blocked={session.day > today || session.state === 'cancelled' || Boolean(locked && profile.role !== 'admin')}
        openHistory={setHistory} onSaved={lectures.refresh} />
    </>}
    {history && <StudentHistory key={history.id} learner={history} offering={offering} weeks={weeks}
      sessions={lectures.data} onClose={() => setHistory(null)} />}
    {lectureEditor && <Editor title={lectureEditor.values.id ? 'Edit lecture' : 'Add lecture'} initial={lectureEditor.values}
      fields={lectureEditor.values.id ? lectureFields.slice(2) : lectureFields}
      onClose={() => { setLectureEditor(null); refresh(); }}
      onSave={async (values) => {
        if (profile.role !== 'admin' && lectureLocked(locks.data, offering.semesterId, lectureEditor.week.number, values.day)) {
          throw new Error('An administrator locked attendance for this date or week.');
        }
        const id = await saveLecture(profile, offering, lectureEditor.week, lectureEditor.part, values);
        setSelected(id);
      }} />}
  </>;
}

function LectureRoster({ offering, profile, session, blocked, openHistory, onSaved }) {
  const [search, setSearch] = useState('');
  const [edit, setEdit] = useState(null);
  const [teacherEdit, setTeacherEdit] = useState(false);
  const roster = useResource(async () => {
    const people = await readList(coursePath(offering.id, 'members'), [], 2000);
    return Promise.all(people.map(async (person) => ({
      ...person, mark: await readRecord(personPath(offering.id, person.id, 'attendance', session.id)),
    })));
  }, offering.id + ':' + session.id);
  const teacher = useResource(() => profile.role === 'admin'
    ? readRecord(teacherLecturePath(offering.teacherId, offering, session)) : null, session.id, null);
  const rows = roster.data.filter((person) => [person.name, person.registration].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const future = session.day > dayKey();
  return <>
    {profile.role === 'admin' && <Item title={offering.teacher} detail="Teaching attendance" icon="person-outline">
      <ErrorText value={teacher.error?.message} />
      <AttendanceStatus value={future ? 'notMarked' : session.state === 'cancelled' ? 'cancelled' : teacher.data?.status} />
      <Button title="Mark teacher attendance" variant="subtle" disabled={blocked || teacher.loading}
        onPress={() => setTeacherEdit(true)} />
    </Item>}
    <Field label="Find a student" placeholder="Name or registration number" value={search} onChangeText={setSearch} />
    <Feedback resource={roster} />
    {!roster.loading && roster.data.length > 0 && !rows.length && <Message title="No matching students" />}
    {rows.map((person) => <Item key={person.id} title={person.name} detail={person.registration} icon="person-outline"
      onPress={blocked ? undefined : () => setEdit(person)}>
      <AttendanceStatus value={future ? 'notMarked' : session.state === 'cancelled' ? 'cancelled' : person.mark?.status} />
      <Button title="Weekly history" variant="ghost" onPress={() => openHistory(person)} />
    </Item>)}
    {edit && <Editor title={edit.name} initial={{ status: edit.mark?.status ?? 'notMarked' }} fields={[statusField]}
      onClose={() => { setEdit(null); roster.refresh(); }}
      onSave={async (values) => { await saveLectureMark(profile, offering, edit, session, values.status); onSaved(); }} />}
    {teacherEdit && <Editor title="Teacher attendance" initial={teacher.data || { status: 'notMarked' }}
      fields={[statusField, field('note', 'Remarks', { multiline: true, maxLength: 500 })]}
      onClose={() => { setTeacherEdit(false); teacher.refresh(); }}
      onSave={async (values) => { await saveTeacherLecture(offering, session, values); onSaved(); }} />}
  </>;
}

function StudentHistory({ learner, offering, weeks, sessions, onClose }) {
  const history = useResource(() => studentAttendance(offering, learner.id, sessions), learner.id);
  return <>
    <Heading title={learner.name} description="Weekly attendance" action={<Button title="Close history" variant="ghost" onPress={onClose} />} />
    <Feedback resource={history} />
    {!history.loading && !history.error && <WeeklyAttendance weeks={weeks} rows={history.data} parts={partsFor(offering)} />}
  </>;
}
