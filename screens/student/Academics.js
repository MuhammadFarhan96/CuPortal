import React, { useState } from 'react';
import { Card, Chips, Copy, ErrorText, Feedback, Heading, Item, Message, Page, Progress } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useResource } from '../../hooks/useResource';
import { assessmentItems } from '../../models/portal.mjs';
import { personPath, readList, readRecord } from '../../services/records';
import { gpa, weightedPointsEarned } from '../../utils/academic.mjs';
import { teachingWeeks } from '../../utils/attendance.mjs';
import { semesterFor, studentAttendance } from '../../services/attendance';
import { WeeklyAttendance } from '../../components/WeeklyAttendance';
import { AssessmentSections } from '../../components/AssessmentSections';
import { ClassSelector } from '../faculty/Gradebook';

export function StudentRecords({ route,fixedView }) {
  const { profile } = useAuth();
  const [offering,setOffering] = useState(route.params?.offering || null);
  const [selectedView,setView] = useState(route.params?.view || 'attendance');
  const view = fixedView || selectedView;
  const policy = useResource(() => readRecord('policies/default'),'student.policy',null);
  const semester = useResource(() => offering && view === 'attendance' ? semesterFor(offering) : null,
    [offering?.semesterId,view].join(':'),null);
  const resource = useResource(() => !offering ? [] : view === 'attendance' ? studentAttendance(offering,profile.id)
    : readList(personPath(offering.id,profile.id,'marks')),
    [profile.id,offering?.id,view].join(':'));
  const threshold = policy.data?.attendance;
  const raw = [...resource.data];
  const items = assessmentItems.filter((entry) => offering?.lab || !entry.lab);
  const earned = view === 'marks' ? weightedPointsEarned(items,raw,policy.data?.weights?.[offering?.lab ? 'lab' : 'theory']) : null;
  return <Page refresh={() => { resource.refresh(); semester.refresh(); policy.refresh(); }} refreshing={resource.loading || semester.loading}>
    <Heading title={fixedView === 'attendance' ? 'Attendance' : fixedView === 'marks' ? 'Marks' : 'My academic records'}
      description={[profile.name,profile.registration].filter(Boolean).join(' · ')} />
    {offering && <Copy variant="label">{offering.title}</Copy>}
    <ClassSelector profile={profile} selected={offering} onChange={setOffering} autoSelect={Boolean(fixedView)} />
    {!fixedView && <Chips items={[{ value:'attendance',label:'Attendance' },{ value:'marks',label:'Marks' }]} value={view} onChange={setView} />}
    {offering && (resource.loading || resource.error) && <Feedback resource={resource} />}
    <ErrorText value={policy.error?.message} />
    {offering && view === 'attendance' && <>
      <Feedback resource={semester} />
      {!semester.loading && !semester.error && !semester.data && <Message title="Semester calendar unavailable" />}
      {!resource.loading && !resource.error && <WeeklyAttendance key={offering.id} weeks={teachingWeeks(semester.data)}
        rows={raw} parts={offering.lab ? ['theory','lab'] : ['theory']} threshold={threshold} />}
    </>}
    {offering && view === 'marks' && !resource.loading && !resource.error && <>
      <AssessmentSections key={offering.id} hasLab={offering.lab} marks={raw} />
      {earned != null && <Copy variant="small" muted>Estimated weighted points earned · {earned} / 100</Copy>}
    </>}
  </Page>;
}

export function Results() {
  const { profile,demoAccessRole } = useAuth();
  const resource = useResource(() => readList('users/' + profile.id + '/results',[['published','==',true]]),profile.id);
  const cgpa = gpa(resource.data.flatMap((row) => row.courses));
  return <Page refresh={resource.refresh} refreshing={resource.loading}>
    <Heading title="Semester results" description={[profile.name,profile.registration].filter(Boolean).join(' · ')} />
    <Card><Copy variant="section">Cumulative GPA</Copy><Copy variant="hero">{cgpa == null ? '—' : cgpa.toFixed(2)}</Copy>
      <Copy muted>Credit-weighted across published semesters</Copy></Card>
    <Feedback resource={resource} empty="No semester results published" />
    {resource.data.map((term) => <Card key={term.id}><Heading title={term.semester} description={'Semester GPA · ' + (gpa(term.courses)?.toFixed(2) || '—')} />
      {(demoAccessRole || /^demo-live-v1-previous-/.test(term.id) || /^(?:Practice semester|DEMO)\b/i.test(term.semester)) &&
        <Copy muted variant="small">Sample academic results for the CuPortal project</Copy>}
      {term.courses.map((row) => <Item key={row.code} title={row.code + ' · ' + row.title}
        detail={row.credits + ' credit hours · Grade ' + row.grade + ' · ' + row.points + ' grade points'}>
        <Progress label="Course score" value={row.score} />
      </Item>)}
    </Card>)}
  </Page>;
}
