import React, { useState } from 'react';
import { serverTimestamp } from 'firebase/firestore';
import { Button, Card, Chips, Copy, ErrorText, Feedback, Heading, Item, Message, Page, Progress, confirm } from '../../components/ui';
import { Attachment, choice, Editor, field, options } from '../../components/Workbench';
import { useAuth } from '../../context/AuthContext';
import { useAction } from '../../hooks/useAction';
import { useResource } from '../../hooks/useResource';
import { downloadFile, uploadFile, deleteFile } from '../../services/files';
import { newId, put, readList, ref, staffAttendance } from '../../services/records';
import { auth, db } from '../../services/firebase';
import { runTransaction } from 'firebase/firestore';
import { dateRange, dayKey } from '../../utils/academic.mjs';
import { StaffAttendanceHistory } from '../common/StaffAttendance';

const statuses = ['pending','approved','rejected'];
const dateInput = { placeholder: 'YYYY-MM-DD' };
const leaveFields = [choice('type','Leave type',['Medical','Personal','Professional']),field('start','Start date',dateInput),
  field('end','End date',dateInput),field('reason','Reason',{ multiline: true })];

export function LeaveScreen() {
  const { profile } = useAuth();
  const faculty = profile.role === 'faculty';
  const [status, setStatus] = useState('all');
  const [draft, setDraft] = useState(null);
  const [review, setReview] = useState(null);
  const [progress, setProgress] = useState(null);
  const action = useAction();
  const resource = useResource(() => readList('leaves', faculty ? [['facultyId','==',profile.id]]
    : profile.role === 'departmentHead' ? [['departmentId','==',profile.departmentId]] : []), profile.id);
  const rows = resource.data.filter((row) => status === 'all' || row.status === status)
    .sort((a,b) => b.start.localeCompare(a.start));
  function close() { setDraft(null); setReview(null); setProgress(null); resource.refresh(); }
  async function submit(values) {
    const days = dateRange(values.start,values.end);
    const reason = (values.reason || '').trim();
    if (!reason || reason.length > 2000) throw new Error('Enter a reason of up to 2,000 characters.');
    const id = newId('leaves');
    let fileId = '';
    try {
      fileId = await uploadFile(values.attachment,{ kind:'leave',id,anchor:'' },setProgress);
      await put('leaves/' + id,{ facultyId:profile.id, facultyName:profile.name, departmentId:profile.departmentId,
        type:values.type,start:values.start,end:values.end,days,reason,fileId,status:'pending',remarks:'',at:serverTimestamp() });
    } catch (error) {
      await deleteFile(fileId).catch(() => {});
      throw error;
    }
  }
  async function decide(values,status) {
    const remarks = (values.remarks || '').trim();
    if (remarks.length > 1000) throw new Error('Keep remarks to 1,000 characters.');
    if (status === 'approved') dateRange(values.start, values.end);
    await runTransaction(db, async (transaction) => {
      const record = await transaction.get(ref('leaves/' + values.id));
      if (record.data()?.status !== 'pending') throw new Error('This request already has a decision.');
      transaction.update(record.ref,{ status,remarks,reviewer:auth.currentUser.uid,reviewedAt:serverTimestamp() });
    });
  }
  return <Page refresh={resource.refresh} refreshing={resource.loading}>
    <Heading title={faculty ? 'My leave' : 'Leave requests'} description={faculty ? 'Request leave and track its decision.' : 'Review requests and supporting documents.'}
      action={faculty && <Button title="Request leave" icon="add" onPress={() => setDraft({ type:'Medical',start:dayKey(),end:dayKey() })} />} />
    <Chips items={['all',...statuses]} value={status} onChange={setStatus} /><Feedback resource={resource} /><ErrorText value={action.error} />
    {!resource.loading && resource.data.length > 0 && !rows.length && <Message title="No requests match this status" />}
    {rows.map((row) => <Item key={row.id} title={faculty ? row.type + ' leave' : row.facultyName}
      detail={row.start + ' to ' + row.end + (faculty ? '' : ' · ' + row.type)} status={row.status} icon="calendar-clear-outline">
      <Copy>{row.reason}</Copy>
      {row.remarks ? <Copy muted>Remarks · {row.remarks}</Copy> : null}
      {row.fileId ? <Button title="Open supporting file" icon="download-outline" variant="subtle" disabled={action.busy}
        onPress={() => action.run(() => downloadFile(row.fileId))} /> : null}
      {!faculty && row.status === 'pending' && <Button title="Review request" onPress={() => setReview(row)} />}
    </Item>)}
    {draft && <Editor title="Request leave" initial={draft} fields={leaveFields} onClose={close} onSave={submit} submit="Submit request">
      {(values,set) => <Attachment value={values.attachment} onChange={(file) => set('attachment',file)} progress={progress} />}
    </Editor>}
    {review && <Editor title={'Review ' + review.facultyName} initial={review} onClose={close}
      fields={[field('remarks','Decision remarks',{ multiline:true })]} submit="Approve leave"
      onSave={(values) => decide(values,'approved')} extraActions={[{ title:'Reject leave',run:(values) => decide(values,'rejected') }]}>
      {() => <Copy muted>{review.type} leave · {review.start} to {review.end}</Copy>}
    </Editor>}
  </Page>;
}

export function StaffOverview() {
  const { profile } = useAuth();
  const member = profile.role === 'faculty';
  const [selected,setSelected] = useState(member ? profile.id : '');
  const teachers = useResource(() => member ? [profile] : readList('users',
    [['role','==','faculty'],['departmentId','==',profile.departmentId]]), profile.id);
  const insights = useResource(async () => {
    const rows = member ? [profile] : await readList('users',
      [['role','==','faculty'],['departmentId','==',profile.departmentId]]);
    return Promise.all(rows.filter((row) => row.active).map(async (row) => ({
      ...row, attendance:await staffAttendance(row.id,row.departmentId),
    })));
  }, profile.id + ':staff');
  const person = insights.data.find((row) => row.id === selected);
  const counts = ['present','absent','leave'].map((status) => ({
    status, total:insights.data.filter((row) => row.attendance.find((item) => item.day === dayKey())?.status === status).length,
  }));
  return <Page refresh={() => { teachers.refresh(); insights.refresh(); }} refreshing={insights.loading}>
    <Heading title={member ? 'My attendance' : 'Faculty attendance'} description={member ? 'Your staff days and teaching lectures by week.' : 'Attendance for your department.'} />
    <Feedback resource={insights} />
    {!member && <Card><Copy variant="section">Today · {dayKey()}</Copy>
      {counts.map(({ status,total }) => <Copy key={status}>{status[0].toUpperCase() + status.slice(1)} · {total}</Copy>)}
      <Copy muted>Unrecorded · {insights.data.length - counts.reduce((sum,row) => sum + row.total,0)}</Copy>
      <Chips label="Faculty" items={options(teachers.data.filter((row) => row.active))} value={selected} onChange={setSelected} />
    </Card>}
    {person && <><Copy variant="section">{person.name}</Copy><StaffAttendanceHistory key={person.id} teacher={person} /></>}
  </Page>;
}
