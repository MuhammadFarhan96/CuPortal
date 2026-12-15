import React, { useState } from 'react';
import { serverTimestamp, runTransaction } from 'firebase/firestore';
import { Button, Card, Chips, Copy, ErrorText, Feedback, Heading, Item, Message, Page } from '../../components/ui';
import { Attachment, Editor, field } from '../../components/Workbench';
import { useAuth } from '../../context/AuthContext';
import { useAction } from '../../hooks/useAction';
import { useResource } from '../../hooks/useResource';
import { db } from '../../services/firebase';
import { deleteFile, downloadFile, uploadFile } from '../../services/files';
import { coursePath, drop, newId, put, readList, readRecord, ref } from '../../services/records';
import { campusDeadline, dayKey, numberValue } from '../../utils/academic.mjs';
import { ClassSelector } from './Gradebook';

const dateFormat = new Intl.DateTimeFormat('en-CA',{ timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit' });
const timeFormat = new Intl.DateTimeFormat('en-GB',{ timeZone:'Asia/Karachi',hour:'2-digit',minute:'2-digit',hourCycle:'h23' });
const textFields = [field('title','Title'),field('description','Instructions',{ multiline:true })];
const deadlineFields = [field('day','Deadline date',{ placeholder:'YYYY-MM-DD' }),field('time','Deadline time (PKT)',{ placeholder:'HH:MM' }),
  field('maximum','Maximum marks',{ keyboardType:'decimal-pad' })];

export function Coursework({ route,fixedView }) {
  const { profile } = useAuth();
  const [offering,setOffering] = useState(route.params?.offering || null);
  const [selectedView,setView] = useState(route.params?.view || 'assignments');
  const view = fixedView || selectedView;
  return <Page>
    <Heading title={fixedView === 'materials' ? 'Lecture materials' : fixedView === 'assignments' ? 'Assignments' : 'Coursework'} />
    {offering && <Copy variant="label">{offering.title}</Copy>}
    <ClassSelector profile={profile} selected={offering} onChange={setOffering} autoSelect={Boolean(fixedView)} />
    {!fixedView && <Chips items={[{ value:'assignments',label:'Assignments' },{ value:'materials',label:'Lecture materials' }]} value={view} onChange={setView} />}
    {offering && <CourseworkList key={offering.id + view} offering={offering} view={view} profile={profile} />}
  </Page>;
}

function CourseworkList({ offering,view,profile }) {
  const teacher = profile.role === 'faculty';
  const assignment = view === 'assignments';
  const [editor,setEditor] = useState(null);
  const [submission,setSubmission] = useState(null);
  const [review,setReview] = useState(null);
  const [progress,setProgress] = useState(null);
  const action = useAction();
  const prefix = coursePath(offering.id,view);
  const report = useResource(async () => {
    const records = await readList(prefix);
    if (teacher || !assignment) return records;
    return Promise.all(records.map(async (row) => ({ ...row,solution:await readRecord(prefix + '/' + row.id + '/submissions/' + profile.id) })));
  }, prefix);
  const submissions = useResource(async () => {
    if (!review) return [];
    const [rows,students] = await Promise.all([readList(prefix + '/' + review.id + '/submissions'),readList(coursePath(offering.id,'members'))]);
    return rows.map((row) => ({ ...row,name:students.find((student) => student.id === row.id)?.name || 'Former student' }));
  }, review?.id, []);
  function close() { setEditor(null); setSubmission(null); setProgress(null); report.refresh(); submissions.refresh(); }
  async function withFile(asset,scope,existing,operation) {
    let fileId = existing || '';
    if (asset) fileId = await uploadFile(asset,scope,setProgress);
    try { await operation(fileId); } catch (error) {
      if (asset) await deleteFile(fileId).catch(() => {});
      throw error;
    }
    if (asset && existing && existing !== fileId) await deleteFile(existing).catch(() => {});
  }
  async function saveContent(values) {
    const title = values.title?.trim();
    if (!title || title.length > 120) throw new Error('Enter a title of up to 120 characters.');
    const id = values.id || newId(prefix);
    const description = (values.description || '').trim();
    const settings = assignment ? { due:campusDeadline(values.day,values.time),
      maximum:numberValue(values.maximum,'Maximum marks',1,1000) } : {};
    if (!assignment && !values.fileId && !values.attachment) throw new Error('Choose a lecture file.');
    await withFile(values.attachment,{ kind:assignment ? 'assignment' : 'lecture',id:offering.id,anchor:id },
      values.fileId, (fileId) => put(prefix + '/' + id,{ title,description,fileId,...settings }));
  }
  async function submitSolution(values) {
    if (!values.attachment) throw new Error('Choose your solution file.');
    const path = prefix + '/' + values.id + '/submissions/' + profile.id;
    const scope = { kind:'submission',id:offering.id,anchor:values.id };
    let oldFile = '';
    const id = await uploadFile(values.attachment,scope,setProgress);
    try {
      await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(ref(path));
        if (snapshot.data()?.grade != null) throw new Error('This submission has already been graded.');
        oldFile = snapshot.data()?.fileId || '';
        transaction.set(snapshot.ref,{ fileId:id,submittedAt:serverTimestamp(),grade:null,feedback:'' });
      });
    } catch (error) {
      await deleteFile(id).catch(() => {});
      throw error;
    }
    if (oldFile) await deleteFile(oldFile).catch(() => {});
  }
  const canSubmit = (row) => row.due?.toMillis() >= Date.now() && row.solution?.grade == null;
  return <>
    {teacher && <Button title={assignment ? 'Create assignment' : 'Upload lecture material'} icon="add"
      onPress={() => setEditor({ day:dayKey(),time:'23:59' })} />}
    <Button title="Refresh coursework" icon="refresh-outline" variant="ghost" onPress={() => { report.refresh(); submissions.refresh(); }} />
    <Feedback resource={report} empty={assignment ? "No assignments posted" : "No lecture materials posted"} /><ErrorText value={action.error} />
    {report.data.map((row) => <Item key={row.id} title={row.title} icon={assignment ? 'clipboard-outline' : 'folder-open-outline'}
      detail={row.due ? 'Due ' + dateFormat.format(row.due.toDate()) + ' · ' + timeFormat.format(row.due.toDate()) + ' PKT' : undefined}
      status={assignment && !teacher ? row.solution?.grade != null ? 'Graded' : row.solution ? 'Submitted'
        : canSubmit(row) ? 'Open' : 'Closed' : undefined}>
      {row.description && <Copy muted>{row.description}</Copy>}
      {row.fileId && <Button title="Download attachment" variant="subtle" icon="download-outline" disabled={action.busy}
        onPress={() => action.run(() => downloadFile(row.fileId))} />}
      {teacher && <Button title="Edit details" variant="ghost" onPress={() => setEditor({ ...row,
        day:row.due && dateFormat.format(row.due.toDate()),time:row.due && timeFormat.format(row.due.toDate()) })} />}
      {teacher && assignment && <Button title="View submissions" onPress={() => setReview(row)} />}
      {!teacher && assignment && canSubmit(row) && <Button title={row.solution ? 'Replace solution' : 'Submit solution'} onPress={() => setSubmission(row)} />}
      {!teacher && row.solution?.grade != null && <Copy variant="label">Grade · {row.solution.grade} / {row.maximum}</Copy>}
      {!teacher && row.solution?.feedback ? <Copy muted>{row.solution.feedback}</Copy> : null}
    </Item>)}
    {editor && <Editor title={editor.id ? 'Edit coursework' : assignment ? 'Create assignment' : 'Upload lecture material'}
      initial={editor} fields={assignment ? [...textFields,...deadlineFields] : textFields} onSave={saveContent} onClose={close}
      onDelete={editor.id && (async () => {
        const path = prefix + '/' + editor.id;
        if (assignment && (await readList(path + '/submissions',[],1)).length) throw new Error('This assignment has student submissions.');
        await drop(path);
        await deleteFile(editor.fileId);
      })}>
      {(values,set) => <Attachment value={values.attachment} onChange={(asset) => set('attachment',asset)} progress={progress} required={!assignment} />}
    </Editor>}
    {submission && <Editor title="Submit solution" initial={submission} fields={[]} onClose={close} onSave={submitSolution} submit="Submit">
      {(values,set) => <Attachment value={values.attachment} onChange={(asset) => set('attachment',asset)} progress={progress} required />}
    </Editor>}
    {review && <Card>
      <Heading title="Submissions" description={review.title} action={<Button title="Close" variant="ghost" onPress={() => setReview(null)} />} />
      <Feedback resource={submissions} />
      {submissions.data.map((row) => <SubmissionGrade key={row.id} row={row} assignment={review} prefix={prefix} onSave={submissions.refresh} />)}
    </Card>}
  </>;
}

function SubmissionGrade({ row,assignment,prefix,onSave }) {
  const [edit,setEdit] = useState(false);
  const action = useAction();
  return <Item title={row.name} detail={row.grade == null ? 'Awaiting grade' : row.grade + ' / ' + assignment.maximum}>
    <Button title="Download solution" variant="subtle" icon="download-outline" busy={action.busy} onPress={() => action.run(() => downloadFile(row.fileId))} />
    <ErrorText value={action.error} /><Button title="Grade submission" onPress={() => setEdit(true)} />
    {edit && <Editor title={row.name} initial={row} fields={[field('grade','Grade',{ keyboardType:'decimal-pad' }),field('feedback','Feedback',{ multiline:true })]}
      onClose={() => { setEdit(false); onSave(); }} onSave={async (values) => {
        const path = prefix + '/' + assignment.id + '/submissions/' + row.id;
        await runTransaction(db, async (transaction) => {
          const latest = await transaction.get(ref(path));
          if (latest.data()?.fileId !== row.fileId) throw new Error('The student replaced this solution. Refresh before grading.');
          transaction.update(latest.ref,{ grade:numberValue(values.grade ?? '','Grade',0,assignment.maximum),feedback:(values.feedback || '').trim() });
        });
      }} />}
  </Item>;
}
