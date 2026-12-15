import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Brand } from '../../components/Brand';
import { Button, Card, Copy, Feedback, Heading, IconTile, Item, Message, Page, Progress, styles } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { PortalGrid } from '../../components/PortalGrid';
import { useResource } from '../../hooks/useResource';
import { roles } from '../../models/portal.mjs';
import { countRecords, coursePath, feeds, personPath, readList, readRecord, staffAttendance, userOfferings, watchList } from '../../services/records';
import { campusWeekday, dayKey, percent } from '../../utils/academic.mjs';
import { lectureList, studentAttendance } from '../../services/attendance';
import { attendanceSummary } from '../../utils/attendance.mjs';
import { workspaceActions } from './Workspace';

const tones = ['blue','teal','amber','rose'];

const dashStyles = StyleSheet.create({
  hero:{ backgroundColor:'#101D3B',borderRadius:20,padding:15,gap:9,overflow:'hidden' },
  orbit:{ position:'absolute',width:245,height:245,borderRadius:123,borderWidth:1,borderColor:'#345181',right:-98,top:-70 },
  heroCopy:{ flex:1,gap:3 },
});

const classStats = async (profile,classes) => Promise.all(classes.map(async (offering) => {
  const [timetable,assignments,papers] = await Promise.all(['timetable','assignments','papers'].map((kind) => readList(coursePath(offering.id,kind))));
  let pending = 0;
  let attendance = [];
  let marks = [];
  if (profile.role === 'student') {
    const [recordedAttendance,recordedMarks,solutions] = await Promise.all([
      studentAttendance(offering,profile.id),
      readList(personPath(offering.id,profile.id,'marks')),
      Promise.all(assignments.map((task) => readRecord(coursePath(offering.id,'assignments',task.id) + '/submissions/' + profile.id))),
    ]);
    attendance = recordedAttendance;
    marks = recordedMarks;
    pending = assignments.filter((task,i) => task.due.toMillis() >= Date.now() && !solutions[i]).length;
  } else {
    const submissions = await Promise.all(assignments.map((task) => readList(coursePath(offering.id,'assignments',task.id) + '/submissions')));
    pending = submissions.flat().filter((entry) => entry.grade == null).length;
  }
  return { ...offering,timetable,papers,pending,attendance,marks };
}));

async function dashboard(profile) {
  if (profile.role === 'admin') {
    const [students,teachers,courses,departments,classes] = await Promise.all([
      countRecords('users',[['role','==','student']]),countRecords('users',[['role','==','faculty']]),
      countRecords('courses'),countRecords('departments'),readList('offerings',[],5),
    ]);
    const sampled = await Promise.all(classes.slice(0,5).map(async (offering) => {
      const roster = await readList(coursePath(offering.id,'members'),[],5);
      const sessions = await lectureList(offering);
      return Promise.all(roster.map(async (person) => {
        const [attendance,marks] = await Promise.all([studentAttendance(offering,person.id,sessions),
          readList(personPath(offering.id,person.id,'marks'))]);
        return { attendance,marks };
      }));
    }));
    return { tiles:[['Students',students,'people-outline'],['Faculty',teachers,'person-outline'],
      ['Courses',courses,'book-outline'],['Departments',departments,'business-outline']],
    attendance:sampled.flat().flatMap((row) => row.attendance),marks:sampled.flat().flatMap((row) => row.marks) };
  }
  if (profile.role === 'exam') {
    const [papers,classes] = await Promise.all([readList('examRegistry',[],200),userOfferings(profile)]);
    return { tiles:[['Published',papers.filter((row) => row.published).length,'calendar-outline'],
      ['Drafts',papers.filter((row) => !row.published).length,'document-outline'],['Sections',new Set(classes.map((row) => row.sectionId)).size,'albums-outline'],
      ['Upcoming exams',papers.filter((row) => row.published && row.day >= dayKey()).length,'time-outline']],
    upcoming:papers.filter((row) => row.published && row.day >= dayKey()) };
  }
  if (profile.role === 'departmentHead') {
    const [people,requests] = await Promise.all([readList('users',[['departmentId','==',profile.departmentId],['role','==','faculty']]),
      readList('leaves',[['departmentId','==',profile.departmentId],['status','==','pending']])]);
    const histories = await Promise.all(people.filter((row) => row.active).map((row) => staffAttendance(row.id,row.departmentId)));
    const today = histories.flat().filter((row) => row.day === dayKey());
    return { tiles:[['Present today',today.filter((row) => row.status === 'present').length,'checkmark-circle-outline'],
      ['Absent today',today.filter((row) => row.status === 'absent').length,'close-circle-outline'],
      ['On leave today',today.filter((row) => row.status === 'leave').length,'calendar-clear-outline'],
      ['Pending requests',requests.length,'file-tray-outline']] };
  }
  const data = await classStats(profile,await userOfferings(profile));
  const student = profile.role === 'student';
  const today = data.flatMap((offering) => offering.timetable.filter((slot) => slot.weekday === campusWeekday()).map((slot) => ({ ...slot, offering })));
  const upcoming = data.flatMap((offering) => offering.papers).filter((row) => row.day >= dayKey());
  return { tiles:[[student ? 'Enrolled courses' : 'Assigned classes',data.length,'school-outline'],
    [student ? 'Pending assignments' : 'Ungraded submissions',data.reduce((sum,row) => sum + row.pending,0),'clipboard-outline'],
    [student ? 'Classes today' : 'Enrolled seats',student ? today.length : data.reduce((sum,row) => sum + (row.studentCount || 0),0),'people-outline'],
    ['Upcoming exams',upcoming.length,'calendar-outline']],
    today,upcoming,classes:data,attendance:student ? data.flatMap((row) => row.attendance) : null,
    marks:student ? data.flatMap((row) => row.marks) : null };
}

export function Dashboard({ navigation }) {
  const { profile,demoAccessRole } = useAuth();
  const resource = useResource(() => dashboard(profile),profile.id, null);
  const data = resource.data;
  const role = roles[profile.role];
  const studentDetails = [profile.registration,profile.program,profile.batch].filter(Boolean).join(' · ');
  const today = [...(data?.today || [])].sort((a,b) => a.start.localeCompare(b.start));
  const exams = [...(data?.upcoming || [])].sort((a,b) => (a.day + a.start).localeCompare(b.day + b.start));
  const hasSchedule = ['student','faculty'].includes(profile.role);
  return <Page refresh={resource.refresh} refreshing={resource.loading}>
    <View style={dashStyles.hero}>
      <View style={dashStyles.orbit} /><View style={[dashStyles.orbit,{ right:-126,top:-89 }]} />
      <Brand compact />
      <View style={styles.split}><View style={dashStyles.heroCopy}>
        <Copy variant="title" color="#FFFFFF">Hello, {profile.name}</Copy>
        <Copy variant="small" color="#BFCFF3">{profile.role === 'student' && studentDetails ? studentDetails :
          new Date().toLocaleDateString(undefined,{ weekday:'long',month:'long',day:'numeric',timeZone:'Asia/Karachi' })}</Copy>
      </View><IconTile name={role.icon} color="#FAD481" background="#29416A" /></View>
    </View>
    {demoAccessRole && <Copy variant="small" muted>Academic project workspace · Sample records</Copy>}
    <Feedback resource={resource} />
    {data && <PortalGrid items={data.tiles.map(([title,value,icon],index) => ({
      id:title,title,value,icon,tone:tones[index % tones.length],
    }))} />}
    <View style={styles.section}><Copy variant="section">Quick actions</Copy>
      <PortalGrid items={workspaceActions(profile.role).slice(0,profile.role === 'student' ? 4 : 2)}
        onSelect={({ id }) => navigation.navigate(id)} />
    </View>
    {data?.attendance && <Card><Copy variant="section">Academic performance</Copy>
      {profile.role === 'admin' && <Copy muted variant="small">Summary for up to five classes and five students per class</Copy>}
      <Progress label="Attendance" value={attendanceSummary(data.attendance).rate} />
      <Progress label="Recorded marks" value={percent(data.marks.reduce((sum,row) => sum + row.obtained,0),
        data.marks.reduce((sum,row) => sum + row.maximum,0))} />
    </Card>}
    {hasSchedule && <View style={styles.section}><View style={styles.split}><Copy variant="section">Today’s classes</Copy>
      <Button title="Timetable" variant="ghost" onPress={() => navigation.navigate('Timetable')} /></View>
      {today.length ? today.slice(0,4).map((slot) => <Item key={slot.offering.id + slot.id} title={slot.offering.title}
        detail={slot.start + '–' + slot.end + ' · ' + slot.room} icon="time-outline" />)
        : <Message title="No classes scheduled today" icon="calendar-clear-outline" />}</View>}
    {(hasSchedule || profile.role === 'exam') && exams.length > 0 && <View style={styles.section}><Copy variant="section">Upcoming examinations</Copy>
      {exams.slice(0,3).map((exam) => <Item key={exam.id} title={exam.course}
        detail={exam.day + ' · ' + exam.start + ' · ' + exam.room} icon="calendar-outline" />)}</View>}
    <RecentUpdates profile={profile} classes={data?.classes || []} open={() => navigation.navigate('Updates')} />
  </Page>;
}

function RecentUpdates({ profile, classes, open }) {
  const [notices,setNotices] = useState({});
  const channels = feeds(profile,classes).join(',');
  useEffect(() => {
    setNotices({});
    const stops = channels.split(',').map((channel) =>
      watchList('feeds/' + channel + '/items',[],(rows) => setNotices((current) => ({ ...current,[channel]:rows })),
        () => setNotices((current) => ({ ...current,[channel]:[] })),3));
    return () => stops.forEach((stop) => stop());
  },[channels]);
  const recent = Object.entries(notices).flatMap(([channel,rows]) => rows.map((row) => ({ ...row,key:channel + row.id })))
    .sort((a,b) => (b.at?.toMillis() || 0) - (a.at?.toMillis() || 0)).slice(0,3);
  if (!recent.length) return null;
  return <View style={styles.section}><View style={styles.split}><Copy variant="section">Recent updates</Copy>
    <Button title="View updates" variant="ghost" onPress={open} /></View>
    {recent.map((row) => <Item key={row.key} title={row.title} detail={row.body} icon="notifications-outline" />)}
  </View>;
}

export function MyClasses({ navigation }) {
  const { profile } = useAuth();
  const resource = useResource(() => userOfferings(profile),profile.id);
  return <Page refresh={resource.refresh} refreshing={resource.loading}>
    <Heading title={profile.role === 'student' ? 'Enrolled courses' : 'Assigned classes'} />
    <Feedback resource={resource} />
    {resource.data.map((row) => <Item key={row.id} title={row.title}
      detail={[row.code,row.section,row.teacher,row.credits != null ? row.credits + ' credits' : null,row.lab ? 'Theory + lab' : 'Theory'].filter(Boolean).join(' · ')} icon="book-outline">
      <View style={styles.wrap}>
        <Button title="Academic records" variant="subtle" onPress={() => navigation.navigate(profile.role === 'student' ? 'StudentRecords' : 'Gradebook',{ offering:row })} />
        <Button title="Coursework" variant="ghost" onPress={() => navigation.navigate('Coursework',{ offering:row })} />
      </View>
    </Item>)}
  </Page>;
}
