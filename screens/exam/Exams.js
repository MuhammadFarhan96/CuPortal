import React, { useState } from 'react';
import { Chips, ErrorText } from '../../components/ui';
import { choice, field, options, Workbench } from '../../components/Workbench';
import { useResource } from '../../hooks/useResource';
import { newId, publishExam, readList } from '../../services/records';
import { dayKey } from '../../utils/academic.mjs';

const all = (rows) => [{ value: '', label: 'All' }, ...options(rows)];
export function ExamSchedule() {
  const lookup = useResource(async () => {
    const [classes, departments, semesters, sections] = await Promise.all(
      ['offerings','departments','semesters','sections'].map((path) => readList(path)));
    return { classes, departments, semesters, sections };
  }, 'exam.lookup', { classes: [], departments: [], semesters: [], sections: [] });
  const [department, setDepartment] = useState('');
  const [semester, setSemester] = useState('');
  const [section, setSection] = useState('');
  const [status, setStatus] = useState('');
  const { classes, departments, semesters, sections } = lookup.data;
  const filters = [['departmentId',department],['semesterId',semester],['sectionId',section]].filter(([,value]) => value);
  async function save(values, published = false) {
    const offering = classes.find((item) => item.id === values.offeringId);
    if (!offering) throw new Error('Choose a teaching section.');
    const { type, day, start, end, room } = values;
    await publishExam(values.id || newId('examRegistry'), offering, { type, day, start, end, room: room || '' }, published);
  }
  return <Workbench title="Examination date sheets" description="Check section, room and teacher conflicts before publishing."
    createLabel="Add paper" load={() => readList('examRegistry',[],200)}
    titleFor={(row) => row.code + ' · ' + row.course} detailFor={(row) => [row.type,row.section,row.day,row.start + '–' + row.end,row.room].join(' · ')}
    statusFor={(row) => row.published ? 'Published' : 'Draft'}
    showRecord={(row) => filters.every(([key,value]) => row[key] === value) && (!status || String(row.published) === status)}
    fields={[choice('offeringId','Course and section',classes.map((row) => ({ value: row.id, label: row.code + ' · ' + row.section }))),
      choice('type','Exam type',['midterm','final']),field('day','Exam date',{ placeholder:'YYYY-MM-DD' }),
      field('start','Start time',{ placeholder:'HH:MM' }),field('end','End time',{ placeholder:'HH:MM' }),field('room','Room')]}
    initial={{ type: 'midterm', day: dayKey() }}
    save={(values) => save(values, Boolean(values.published))}
    extraActions={[{ title: 'Publish paper', run: (values) => save(values,true) },
      { title: 'Save as draft', run: (values) => save(values,false) }]}>
    <Chips label="Department" items={all(departments)} value={department} onChange={setDepartment} />
    <Chips label="Semester" items={all(semesters)} value={semester} onChange={setSemester} />
    <Chips label="Section" items={all(sections)} value={section} onChange={setSection} />
    <Chips label="Publication" items={[{ value:'',label:'All' },{ value:'false',label:'Draft' },{ value:'true',label:'Published' }]}
      value={status} onChange={setStatus} /><ErrorText value={lookup.error?.message} />
  </Workbench>;
}
