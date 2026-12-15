import React, { useState } from 'react';
import { Alert } from 'react-native';
import { Button, Card, Chips, Copy, ErrorText, Feedback, Field, Heading, Item, Page, confirm } from '../../components/ui';
import { choice, field, options, Workbench } from '../../components/Workbench';
import { useAction } from '../../hooks/useAction';
import { useResource } from '../../hooks/useResource';
import { roles } from '../../models/portal.mjs';
import { accountFields, createAccount, saveAccount } from '../../services/authentication';
import { announcementsDb, auth } from '../../services/firebase';
import { publishCampus } from '../../services/campus';
import { coursePath, newId, postNotice, readList, saveAudited, saveOffering, setMembership } from '../../services/records';
import { saveAcademicLock, weekLockKey } from '../../services/attendance';
import { lockRangeSlots, savedDateRanges } from '../../utils/academicLocks.mjs';
import { dayKey, numberValue, validDay, validTime } from '../../utils/academic.mjs';
import { DEFAULT_TEACHING_WEEKS, MAX_TEACHING_WEEKS, teachingWeeks } from '../../utils/attendance.mjs';
import { WeekPicker } from '../../components/WeeklyAttendance';
import { StaffAttendanceHistory } from '../common/StaffAttendance';

const rolesForAdmin = Object.entries(roles).filter(([key]) => key !== 'admin').map(([value, entry]) => ({ value, label: entry.label }));
const enabled = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }];
const numeric = { keyboardType: 'decimal-pad' };
const dateInput = { placeholder: 'YYYY-MM-DD', autoCapitalize: 'none' };
const timeInput = { placeholder: 'HH:MM', autoCapitalize: 'none' };
const labels = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function required(value, label, max = 100) {
  const trimmed = String(value || '').trim();
  if (!trimmed || trimmed.length > max) throw new Error(label + ' must contain 1–' + max + ' characters.');
  return trimmed;
}
function select(rows, value, label) {
  const row = rows.find(({ id }) => id === value);
  if (!row) throw new Error('Select ' + label + '.');
  return row;
}
const pathFor = (collection, id) => collection + '/' + (id || newId(collection));
const archiveMessage = 'Remove the referenced classes or use a new catalog entry for future teaching.';

function catalogs() {
  return Promise.all(['departments', 'semesters', 'sections', 'courses'].map((path) => readList(path)))
    .then(([departments, semesters, sections, courses]) => ({ departments, semesters, sections, courses }));
}
const emptyCatalogs = { departments: [], semesters: [], sections: [], courses: [] };

export function Accounts() {
  const departments = useResource(() => readList('departments'), 'account-departments');
  const [filter, setFilter] = useState('');
  const fields = [
    field('name', 'Full name'), field('email', 'Email', { autoCapitalize: 'none', keyboardType: 'email-address' }),
    { ...choice('role', 'Portal', rolesForAdmin), show: (values) => !values.id },
    choice('departmentId', 'Department', options(departments.data), true),
    { ...field('registration', 'Registration number'), show: (values) => values.role === 'student' },
    { ...field('program', 'Degree program'), show: (values) => values.role === 'student' },
    { ...field('campus', 'Campus'), show: (values) => values.role === 'student' },
    { ...field('batch', 'Batch'), show: (values) => values.role === 'student' },
    { ...field('semester', 'Academic semester'), show: (values) => values.role === 'student' },
    { ...field('section', 'Section'), show: (values) => values.role === 'student' },
    { ...field('uid', 'Existing Firebase UID (optional)', { autoCapitalize: 'none' }), show: (values) => !values.id },
    { ...field('password', 'Temporary password', { secret: true, autoCapitalize: 'none' }), show: (values) => !values.id && !values.uid },
  ];
  return <Workbench title="Accounts" description="Authorize students and staff." createLabel="Add account"
    load={() => readList('users', filter ? [['role', '==', filter]] : [])} resourceKey={'accounts:' + filter}
    fields={fields} initial={{ role: 'student', password: '', uid: '', active: true }}
    detailFor={(row) => (roles[row.role]?.label || row.role) + ' · ' + row.email}
    statusFor={(row) => row.active ? 'Active' : 'Inactive'} icon="person-outline"
    save={async (values) => {
      if (values.id) {
        if (values.role === 'admin') throw new Error('Manage administrator profiles through the trusted local script.');
        if (!(await saveAccount(values.id, accountFields(values)))) {
          Alert.alert('Profile saved', 'Campus access could not be synchronized. Retry saving the profile when Realtime Database is available.');
        }
      } else {
        const result = await createAccount(values);
        const verification = result.verificationSent ? 'A verification email was requested.' :
          'Share the sign-in instructions. The user can request verification from CuPortal.';
        Alert.alert('Account authorized', result.campusSynced ? verification :
          verification + ' Campus access could not be synchronized. Retry saving the profile.');
      }
    }}
    extraActions={[{ title: 'Change account activation', run: async (values) => {
      if (!values.id || values.role === 'admin') throw new Error('Select an existing student or staff account.');
      if (!(await saveAccount(values.id, accountFields({ ...values, active: !values.active })))) {
        Alert.alert('Profile activated', 'Campus access could not be synchronized. Retry saving the profile.');
      }
    } }]}><Chips label="Portal" value={filter} onChange={setFilter}
      items={[{ value: '', label: 'All' }, ...rolesForAdmin]} /><ErrorText value={departments.error?.message} /></Workbench>;
}

const catalogLabels = { departments: 'Departments', semesters: 'Semesters', sections: 'Sections', courses: 'Courses' };
export function Catalog() {
  const [kind, setKind] = useState('departments');
  const resource = useResource(catalogs, 'catalog-lookups');
  const catalog = resource.data || emptyCatalogs;
  const fields = {
    departments: [field('name', 'Department name'), field('code', 'Department code')],
    semesters: [field('name', 'Semester name'), field('start', 'Week 1 starts', dateInput), field('end', 'Administrative end date', dateInput),
      field('weeks', 'Teaching weeks', { keyboardType: 'number-pad', placeholder: String(DEFAULT_TEACHING_WEEKS) })],
    sections: [field('name', 'Section name'), choice('departmentId', 'Department', options(catalog.departments)),
      choice('semesterId', 'Semester', options(catalog.semesters))],
    courses: [field('name', 'Course title'), field('code', 'Course code'),
      choice('departmentId', 'Department', options(catalog.departments)),
      field('credits', 'Credit hours', numeric), choice('lab', 'Has a lab', enabled)],
  };
  async function save(values) {
    const data = { name: required(values.name, 'Name', 100) };
    if (kind === 'departments' || kind === 'courses') data.code = required(values.code, 'Code', 20).toUpperCase();
    if (['sections', 'courses'].includes(kind)) data.departmentId = select(catalog.departments, values.departmentId, 'a department').id;
    if (kind === 'sections') data.semesterId = select(catalog.semesters, values.semesterId, 'a semester').id;
    if (kind === 'semesters') {
      if (!validDay(values.start) || !validDay(values.end) || values.start > values.end) throw new Error('Enter a valid semester date range.');
      const weeks = numberValue(values.weeks ?? DEFAULT_TEACHING_WEEKS, 'Teaching weeks', 1, MAX_TEACHING_WEEKS);
      if (!Number.isInteger(weeks)) throw new Error('Enter a whole number of teaching weeks.');
      Object.assign(data, { start: values.start, end: values.end, weeks });
    }
    if (kind === 'courses') {
      const credits = numberValue(values.credits, 'Credits', 1, 12);
      if (!Number.isInteger(credits)) throw new Error('Credit hours must be a whole number.');
      Object.assign(data, { credits, lab: values.lab === true || values.lab === 'yes' });
    }
    await saveAudited(pathFor(kind, values.id), data);
    await resource.refresh();
  }
  async function remove(row) {
    const checks = {
      departments: [['courses', 'departmentId'], ['sections', 'departmentId'], ['users', 'departmentId'], ['offerings', 'departmentId']],
      semesters: [['sections', 'semesterId'], ['offerings', 'semesterId']],
      sections: [['offerings', 'sectionId']],
      courses: [['offerings', 'courseId']],
    };
    const referenced = await Promise.all(checks[kind].map(([collection, fieldName]) => readList(collection, [[fieldName, '==', row.id]], 1)));
    if (referenced.some((matches) => matches.length)) throw new Error(archiveMessage);
    await saveAudited(pathFor(kind, row.id), null);
    await resource.refresh();
  }
  return <Workbench key={kind} title={catalogLabels[kind]} description="Manage the academic catalog." load={() => readList(kind)}
    fields={fields[kind]} initial={kind === 'semesters' ? { weeks: DEFAULT_TEACHING_WEEKS } : { lab: 'no' }} save={save} remove={remove}
    detailFor={(row) => row.code || catalog.departments.find((item) => item.id === row.departmentId)?.name || row.start}
    icon="albums-outline">
    <Chips items={Object.entries(catalogLabels).map(([value, label]) => ({ value, label }))} value={kind} onChange={setKind} />
    <ErrorText value={resource.error?.message} />
  </Workbench>;
}

export function Classes() {
  const lookups = useResource(async () => ({ ...await catalogs(), teachers: await readList('users', [['role', '==', 'faculty']]) }),
    'class-lookups', { ...emptyCatalogs, teachers: [] });
  const lists = lookups.data;
  const [sectionFilter, setSectionFilter] = useState('');
  return <Workbench title="Teaching assignments" description="Assign a teacher to a course and section." createLabel="Add class"
    load={() => readList('offerings', sectionFilter ? [['sectionId', '==', sectionFilter]] : [])}
    resourceKey={'classes:' + sectionFilter}
    titleFor={(row) => row.code + ' · ' + row.title} detailFor={(row) => [row.semester, row.section, row.teacher].join(' · ')}
    fields={[choice('courseId', 'Course', options(lists.courses)), choice('sectionId', 'Section', options(lists.sections)),
      choice('teacherId', 'Assigned faculty', options(lists.teachers.filter((row) => row.active)))]}
    save={async (values) => {
      const course = select(lists.courses, values.courseId, 'a course');
      const section = select(lists.sections, values.sectionId, 'a section');
      const semester = select(lists.semesters, section.semesterId, 'a semester');
      const teacher = select(lists.teachers, values.teacherId, 'a teacher');
      if (!teacher.active || teacher.departmentId !== course.departmentId || section.departmentId !== course.departmentId) {
        throw new Error('The course, active teacher and section must belong to the same department.');
      }
      await saveOffering(values.id || newId('offerings'), { title: course.name, code: course.code, courseId: course.id,
        sectionId: section.id, section: section.name, semesterId: semester.id, semester: semester.name,
        departmentId: course.departmentId, teacherId: teacher.id, teacher: teacher.name, lab: course.lab, credits: course.credits });
    }}>
    <Chips label="Section" value={sectionFilter} onChange={setSectionFilter}
      items={[{ value: '', label: 'All sections' }, ...options(lists.sections)]} /><ErrorText value={lookups.error?.message} />
  </Workbench>;
}

export function Enrollment() {
  const [offeringId, setOffering] = useState('');
  const [search, setSearch] = useState('');
  const classes = useResource(() => readList('offerings'), 'enrollment.classes');
  const students = useResource(() => readList('users', [['role', '==', 'student']]), 'enrollment.students');
  const roster = useResource(() => offeringId ? readList(coursePath(offeringId, 'members')) : [], offeringId);
  const action = useAction();
  const offering = classes.data.find((row) => row.id === offeringId);
  const candidates = students.data.filter((row) => offering && (row.active || roster.data.some((member) => member.id === row.id)) &&
    [row.name, row.registration, row.email].join(' ').toLowerCase().includes(search.toLowerCase()));
  return <Page refresh={() => { classes.refresh(); students.refresh(); roster.refresh(); }} refreshing={roster.loading}>
    <Heading title="Enrollment" description="Add or remove students from a teaching section." />
    <Chips label="Class" items={classes.data.map((row) => ({ value: row.id, label: row.code + ' · ' + row.section }))}
      value={offeringId} onChange={setOffering} />
    <Feedback resource={classes} /><ErrorText value={students.error?.message || roster.error?.message || action.error} />
    {offering && <Field placeholder="Search name, email or registration" value={search} onChangeText={setSearch} />}
    {candidates.map((row) => {
      const enrolled = roster.data.some((member) => member.id === row.id);
      const mutation = () => action.run(() => setMembership(offering, row, 'student', !enrolled), roster.refresh);
      return <Item key={row.id} title={row.name} detail={row.registration} icon="person-outline">
        <Button title={enrolled ? 'Remove enrollment' : 'Enroll'} variant={enrolled ? 'danger' : 'subtle'}
          disabled={action.busy || roster.loading} onPress={enrolled
            ? () => confirm('Remove enrollment?', 'This student will lose access to the class.', mutation) : mutation} />
      </Item>;
    })}
  </Page>;
}

export function Locks() {
  const [mode, setMode] = useState('dates');
  const targets = useResource(async () => {
    const [classes, courses, sections] = await Promise.all(['offerings','courses','sections'].map((path) => readList(path)));
    return { class: classes.map((row) => ({ value: row.id, label: row.code + ' · ' + row.section, semesterId: row.semesterId })),
      course: options(courses), section: sections.map((row) => ({ value:row.id,label:row.name,semesterId:row.semesterId })) };
  }, 'locks.targets', { class: [], course: [], section: [] });
  const modeSwitch = <Chips label="Lock by" items={[{ value: 'dates', label: 'Date range' },{ value: 'week', label: 'Teaching week' }]}
    value={mode} onChange={setMode} />;
  if (mode === 'week') return <WeeklyLocks targets={targets} modeSwitch={modeSwitch} />;
  return <Workbench title="Academic locks" description="Each target supports up to four date ranges."
    load={async () => (await readList('locks',[],400)).flatMap((row) => savedDateRanges(row).map((range) => ({
      ...row, ...range, lockId:row.id, id:row.id + ':' + range.slot, savedSlot:range.slot,
    })))}
    fields={[choice('kind', 'Records', ['attendance', 'marks']), choice('scope', 'Scope', ['class', 'course', 'section']),
      choice('target', 'Target', (values) => targets.data[values.scope] || []),
      choice('slot', 'Date range slot', lockRangeSlots.map((value) => ({ value, label:'Range ' + value }))),
      field('start', 'From', dateInput),
      field('end', 'Through', dateInput), choice('active', 'Locked', enabled)]}
    initial={{ kind: 'attendance', scope: 'class', slot: '1', active: 'yes', start: dayKey(), end: dayKey() }}
    titleFor={(row) => row.kind + ' · ' + (targets.data[row.scope]?.find((option) => option.value === row.target)?.label || row.scope)}
    statusFor={(row) => row.active ? 'Active' : 'Inactive'} detailFor={(row) => 'Range ' + row.slot + ' · ' + row.start + ' to ' + row.end}
    save={async ({ lockId, savedSlot, slot, kind, scope, target, start, end, active }) => {
      if (!targets.data[scope]?.some((option) => option.value === target) || !validDay(start) || !validDay(end) || start > end) {
        throw new Error('Choose a target and valid date range.');
      }
      const key = kind + '_' + scope + '_' + target;
      if (lockId && (lockId !== key || savedSlot !== slot)) throw new Error('Add a separate range to change the target or slot.');
      await saveAcademicLock('locks/' + key,{ target:{ kind, scope, target },slot,replace:Boolean(lockId),
        range:{ start,end,active:active === true || active === 'yes' } });
    }} remove={(row) => saveAcademicLock('locks/' + row.lockId,{ slot:row.savedSlot,range:null })}>
    {modeSwitch}
  </Workbench>;
}

function WeeklyLocks({ targets, modeSwitch }) {
  const [semesterId, setSemesterId] = useState('');
  const [scope, setScope] = useState('class');
  const [target, setTarget] = useState('');
  const [week, setWeek] = useState(1);
  const action = useAction();
  const semesters = useResource(() => readList('semesters'),'weekly-lock-terms');
  const locks = useResource(() => readList('locks',[['kind','==','attendance']],2000),'weekly-lock-registry');
  const semester = semesters.data.find((row) => row.id === semesterId);
  const weeks = teachingWeeks(semester);
  const current = weeks.find((row) => row.number === week);
  const id = 'attendance_' + scope + '_' + target;
  const existing = locks.data.find((row) => row.id === id);
  const active = Boolean(existing?.weeks?.[weekLockKey(semesterId,week)]);
  const targetsForScope = (targets.data[scope] || []).filter((row) => !row.semesterId || row.semesterId === semesterId);
  return <Page refresh={() => { locks.refresh(); semesters.refresh(); targets.refresh(); }} refreshing={locks.loading}>
    <Heading title="Academic locks" description="Lock attendance for any teaching week independently of date-range locks." />
    {modeSwitch}
    <Card>
      <Chips label="Semester" items={options(semesters.data)} value={semesterId}
        onChange={(value) => { setSemesterId(value); setWeek(1); setTarget(''); }} />
      {weeks.length > 0 && <WeekPicker weeks={weeks} value={week} onChange={setWeek} />}
      {current && <Copy muted>{current.start} – {current.end}</Copy>}
      <Chips label="Scope" items={[{ value:'class',label:'Course and section' },{ value:'course',label:'Course' },{ value:'section',label:'Section' }]}
        value={scope} onChange={(value) => { setScope(value); setTarget(''); }} />
      <Chips label="Target" items={targetsForScope} value={target} onChange={setTarget} />
      <Button title={active ? 'Unlock selected week' : 'Lock selected week'} icon={active ? 'lock-open-outline' : 'lock-closed-outline'}
        disabled={!current || !target || locks.loading || Boolean(locks.error)} busy={action.busy}
        onPress={() => action.run(() => saveAcademicLock('locks/' + id,undefined,{
          semesterId, week, scope, target, active:!active,
        }),locks.refresh)} />
      <ErrorText value={action.error || locks.error?.message || semesters.error?.message || targets.error?.message} />
    </Card>
    {existing && semester && <Card><Copy variant="section">Locked teaching weeks</Copy>
      <Copy muted>{weeks.filter((entry) => existing.weeks?.[weekLockKey(semesterId,entry.number)])
        .map((entry) => 'Week ' + entry.number).join(', ') || 'No weekly locks for this target.'}</Copy>
    </Card>}
  </Page>;
}

export function TimetableAdmin() {
  const classes = useResource(() => readList('offerings'), 'timetable.class');
  const [offeringId, setOffering] = useState('');
  const offering = classes.data.find((row) => row.id === offeringId);
  return <Workbench key={offeringId} title="Manage timetable" description="Set the recurring weekly schedule." search={false}
    load={() => offeringId ? readList(coursePath(offeringId,'timetable')) : []}
    titleFor={(row) => labels[row.weekday] + ' · ' + row.room} detailFor={(row) => row.start + '–' + row.end + ' · ' + row.part}
    fields={[choice('weekday', 'Weekday', labels.map((label, value) => ({ label, value }))), field('start','Starts',timeInput),
      field('end','Ends',timeInput), field('room','Room'), choice('part','Class type',offering?.lab ? ['theory','lab'] : ['theory'])]}
    initial={{ weekday: 1, part: 'theory' }}
    save={offering && (async ({ id, weekday, start, end, room, part }) => {
      if (!validTime(start) || !validTime(end) || start >= end) throw new Error('Enter a valid time range.');
      const collection = coursePath(offeringId,'timetable');
      await saveAudited(pathFor(collection,id), { weekday, start, end, room: required(room,'Room',80), part });
    })} remove={offering && ((row) => saveAudited(coursePath(offeringId,'timetable',row.id),null))}>
    <Chips label="Class" value={offeringId} onChange={setOffering} items={classes.data.map((row) => ({ value: row.id, label: row.code + ' · ' + row.section }))} />
    <Feedback resource={classes} />
  </Workbench>;
}

export function TeacherAttendanceAdmin() {
  const teachers = useResource(() => readList('users',[['role','==','faculty']]), 'staff.attendance');
  const [selected, setSelected] = useState('');
  const teacher = teachers.data.find((row) => row.id === selected);
  return <Page>
    <Heading title="Teacher attendance" description="Review staff days and teaching lectures by week. Approved leave appears in staff attendance." />
    <Chips label="Faculty" items={options(teachers.data)} value={selected} onChange={setSelected} />
    <Feedback resource={teachers} />
    {teacher && <StaffAttendanceHistory key={teacher.id} teacher={teacher} admin />}
  </Page>;
}

export function ComposeNotice({ profile, classes, onSent }) {
  const [audience, setAudience] = useState(profile.role === 'admin' ? 'everyone' : profile.role === 'departmentHead' ? 'department' : 'class');
  const [target, setTarget] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const action = useAction();
  const audiences = profile.role === 'admin' ? ['everyone','role','class', ...(announcementsDb ? ['campus'] : [])]
    : profile.role === 'departmentHead' ? ['department'] : ['class'];
  async function send() {
    const subject = required(title, 'Title', audience === 'campus' ? 100 : 120);
    const message = required(body, 'Message', audience === 'campus' ? 600 : 1500);
    if (audience === 'campus') return publishCampus(subject,message);
    const feed = audience === 'everyone' ? 'everyone' : audience === 'department' ? 'department_' + profile.departmentId :
      audience === 'role' ? 'role_' + select(Object.keys(roles).map((id) => ({ id })),target,'a role').id :
        'class_' + select(classes,target,'a class').id;
    return postNotice(feed,subject,message);
  }
  return <Card><Copy variant="section">Post notification</Copy>
    <Chips label="Audience" items={audiences} value={audience} onChange={(value) => { setAudience(value); setTarget(''); }} />
    {audience === 'role' && <Chips items={Object.entries(roles).map(([value, role]) => ({ value, label: role.label }))} value={target} onChange={setTarget} />}
    {audience === 'class' && <Chips items={classes.map((row) => ({ value: row.id, label: row.code + ' · ' + row.section }))} value={target} onChange={setTarget} />}
    {audience === 'campus' && <Copy muted variant="small">Available to authorized campus accounts.</Copy>}
    <Field label="Title" value={title} onChangeText={setTitle} /><Field label="Message" value={body} onChangeText={setBody} multiline />
    <ErrorText value={action.error} /><Button title="Publish notification" icon="send-outline" busy={action.busy}
      onPress={() => action.run(send, () => { setTitle(''); setBody(''); onSent?.(); Alert.alert('Notification published'); })} />
  </Card>;
}

export function Audit() {
  return <Workbench title="Audit history" description="Administrative and examination changes." load={() => readList('audit')}
    titleFor={(row) => row.action} detailFor={(row) => row.target + ' · ' + (row.at?.toDate?.().toLocaleString() || '')}
    icon="shield-checkmark-outline" />;
}
