import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Chips, Copy, ErrorText, Feedback, Field, Heading, Item, Page, Progress, ScoreChart, styles } from '../../components/ui';
import { Editor, field, options } from '../../components/Workbench';
import { WeeklyAttendance } from '../../components/WeeklyAttendance';
import { AssessmentSections } from '../../components/AssessmentSections';
import { useAuth } from '../../context/AuthContext';
import { useResource } from '../../hooks/useResource';
import { assessmentItems } from '../../models/portal.mjs';
import { coursePath, drop, personPath, put, readList, readRecord, saveAudited, saveStudentRecord, userOfferings } from '../../services/records';
import { semesterFor, studentAttendance } from '../../services/attendance';
import { dayKey, numberValue, percent, validDay } from '../../utils/academic.mjs';
import { teachingWeeks } from '../../utils/attendance.mjs';
import { LectureAttendance } from './LectureAttendance';

export function ClassSelector({ profile, selected, onChange, autoSelect }) {
  const classes = useResource(() => userOfferings(profile), profile.id + ':selector');
  const first = classes.data[0];
  useEffect(() => {
    if (autoSelect && !selected && first) onChange(first);
  },[autoSelect,selected,first,onChange]);
  return <View style={styles.gap}><Chips label={autoSelect ? 'Select course' : 'Course and section'}
    items={classes.data.map((row) => ({ value:row.id,label:autoSelect && classes.data.filter((entry) => entry.code === row.code).length === 1
      ? row.code : row.code + ' · ' + row.section }))}
    value={selected?.id} onChange={(id) => onChange(classes.data.find((row) => row.id === id))} />
    <Feedback resource={classes} /></View>;
}

export function Gradebook({ route }) {
  const { profile } = useAuth();
  const [offering,setOffering] = useState(route.params?.offering || null);
  const [view,setView] = useState(route.params?.view || 'attendance');
  return <Page>
    <Heading title="Academic records" description="Select a teaching section and record type." />
    <ClassSelector profile={profile} selected={offering} onChange={setOffering} />
    <Chips items={[{ value:'attendance',label:'Attendance' },{ value:'marks',label:'Marks' },{ value:'reports',label:'Class reports' }]}
      value={view} onChange={setView} />
    {offering && (view === 'attendance'
      ? <LectureAttendance key={offering.id} offering={offering} profile={profile} />
      : <ClassRecords key={offering.id + view} offering={offering} view={view} profile={profile} />)}
  </Page>;
}

function ClassRecords({ offering,view,profile }) {
  const [search,setSearch] = useState('');
  const [assessment,setAssessment] = useState('quiz1');
  const [student,setStudent] = useState(null);
  const [configure,setConfigure] = useState(false);
  const [edit,setEdit] = useState(null);
  const items = assessmentItems.filter((item) => offering.lab || !item.lab);
  const roster = useResource(() => readList(coursePath(offering.id,'members')), offering.id);
  const structure = useResource(() => readList(coursePath(offering.id,'assessments')), offering.id);
  const item = structure.data.find((row) => row.id === assessment);
  const entries = useResource(() => view === 'reports' || !item ? [] : Promise.all(roster.data.map(async (person) => ({
    person, record: await readRecord(personPath(offering.id,person.id,'marks',assessment)),
  }))), [offering.id,view,item?.id,roster.data.map((row) => row.id).join(',')].join(':'));
  const visible = entries.data.filter(({ person }) => (person.name + ' ' + person.registration).toLowerCase().includes(search.trim().toLowerCase()));
  const scores = entries.data.flatMap(({ record }) => record ? [100 * record.obtained / record.maximum] : []);
  const bands = [0,20,40,60,80].map((minimum) => scores.filter((score) =>
    score >= minimum && (minimum === 80 || score < minimum + 20)).length);
  function close() { setEdit(null); setConfigure(false); entries.refresh(); structure.refresh(); }
  return <>
    {view === 'marks' && <AssessmentSections hasLab={offering.lab} configurations={structure.data}
      value={assessment} onSelect={setAssessment} />}
    <Card>
      <Copy variant="section">{offering.code} · {offering.section}</Copy>
      {view === 'marks' && <>
        <Copy variant="label">{items.find((row) => row.id === assessment)?.label}</Copy>
        <Copy muted>{item ? 'Maximum ' + item.maximum + ' · ' + item.day : 'Set the assessment date and maximum marks to start recording scores.'}</Copy>
        {(!item || profile.role === 'admin') && <Button title={item ? 'Edit assessment setup' : 'Set up assessment'}
          variant="subtle" onPress={() => setConfigure(true)} />}
        <Field placeholder="Search enrolled students" value={search} onChangeText={setSearch} />
      </>}
      <Button title="Refresh class records" icon="refresh-outline" variant="ghost"
        onPress={() => { roster.refresh(); structure.refresh(); entries.refresh(); }} />
    </Card>
    <Feedback resource={roster} /><ErrorText value={structure.error?.message || entries.error?.message} />
    {view === 'marks' && scores.length > 0 && <Card>
      <Copy variant="section">Class performance</Copy>
      <Progress label={items.find((row) => row.id === assessment)?.label || 'Assessment'} value={percent(
        entries.data.reduce((sum,row) => sum + (row.record?.obtained || 0),0),
        entries.data.reduce((sum,row) => sum + (row.record?.maximum || 0),0))} />
      <Copy muted variant="small">Students by score band (%)</Copy>
      <ScoreChart values={bands} labels={['0–19','20–39','40–59','60–79','80–100']} />
    </Card>}
    {view === 'reports' ? <Chips label="Student" items={options(roster.data)} value={student?.id}
      onChange={(id) => setStudent(roster.data.find((row) => row.id === id))} /> : visible.map(({ person,record }) =>
      <Item key={person.id} title={person.name} detail={person.registration + (record ? ' · ' + record.obtained + ' / ' + record.maximum : '')}
        icon="person-outline" onPress={item ? () => setEdit({ person,record }) : undefined} />)}
    {view === 'reports' && student && <ClassReport key={student.id} offering={offering} student={student} />}
    {configure && <Editor title="Assessment setup" fields={[field('day','Assessment date',{ placeholder:'YYYY-MM-DD' }),
      field('maximum','Maximum marks',{ keyboardType:'decimal-pad' })]} initial={item || { day:dayKey() }} onClose={close}
      onSave={async (values) => {
        if (!validDay(values.day)) throw new Error('Enter a valid assessment date.');
        const path = coursePath(offering.id,'assessments',assessment);
        const row = { day:values.day,maximum:numberValue(values.maximum,'Maximum marks',1,1000) };
        if (profile.role === 'admin') await saveAudited(path,row); else await put(path,row);
      }} />}
    {edit && item && <Editor title={edit.person.name} onClose={close} initial={edit.record || {}}
      fields={[field('obtained','Obtained marks out of ' + item.maximum,{ keyboardType:'decimal-pad' })]}
      onSave={(values) => saveStudentRecord(profile,personPath(offering.id,edit.person.id,'marks',assessment), {
        obtained:numberValue(values.obtained,'Obtained marks',0,item.maximum),maximum:item.maximum,day:item.day,
      })}
      onDelete={edit.record ? () => {
        const path = personPath(offering.id,edit.person.id,'marks',assessment);
        return profile.role === 'admin' ? saveAudited(path,null) : drop(path);
      } : undefined} />}
  </>;
}

function ClassReport({ offering, student }) {
  const history = useResource(async () => {
    const [semester, attendance, marks] = await Promise.all([semesterFor(offering), studentAttendance(offering,student.id),
      readList(personPath(offering.id,student.id,'marks'))]);
    return { semester, attendance, marks };
  }, offering.id + ':' + student.id, { semester:null, attendance:[], marks:[] });
  return <>
    <Heading title={student.name} description={student.registration} />
    <Feedback resource={history} />
    {!history.loading && !history.error && <>
      <WeeklyAttendance weeks={teachingWeeks(history.data.semester)} rows={history.data.attendance}
        parts={offering.lab ? ['theory','lab'] : ['theory']} />
      <AssessmentSections hasLab={offering.lab} marks={history.data.marks} />
    </>}
  </>;
}
