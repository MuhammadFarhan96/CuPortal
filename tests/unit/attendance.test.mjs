import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attendanceHistory, attendanceSummary, groupAttendance, lectureId, teachingWeeks } from '../../utils/attendance.mjs';

test('semester weeks default to 16 and use seven calendar days across year boundaries', () => {
  const weeks = teachingWeeks({ start:'2026-08-31' });
  assert.equal(weeks.length,16);
  assert.deepEqual(weeks[0],{ number:1,start:'2026-08-31',end:'2026-09-06' });
  assert.deepEqual(weeks[15],{ number:16,start:'2026-12-14',end:'2026-12-20' });
  assert.deepEqual(teachingWeeks({ start:'2026-12-28',weeks:2 }).at(-1),{ number:2,start:'2027-01-04',end:'2027-01-10' });
  assert.deepEqual(teachingWeeks({ start:'2026-02-30',weeks:2 }),[]);
  assert.deepEqual(teachingWeeks({ start:'2026-02-28',weeks:33 }),[]);
});

test('legacy lecture one and multiple same-day theory and lab lectures coexist', () => {
  const day = '2026-09-03';
  const records = [
    { id:day + '_theory',day,part:'theory',status:'present' },
    { id:lectureId(day,'theory',2),day,part:'theory',slot:2,status:'absent' },
    { id:lectureId(day,'lab',1),day,part:'lab',slot:1,status:'leave' },
  ];
  const sessions = [
    { ...records[0],slot:1,state:'conducted' },
    { ...records[1],state:'cancelled' },
    { id:lectureId(day,'theory',3),day,part:'theory',slot:3,state:'conducted' },
    { id:lectureId('2026-09-10','theory',1),day:'2026-09-10',part:'theory',slot:1,state:'scheduled' },
  ];
  const rows = attendanceHistory(sessions,records,day);
  assert.equal(rows.length,5);
  assert.deepEqual(rows.filter((entry) => entry.part === 'theory').map(({ status }) => status),
    ['present','cancelled','notMarked','notMarked']);
  const grouped = groupAttendance(teachingWeeks({ start:'2026-08-31' }),rows);
  assert.equal(grouped.groups[0].rows.length,4);
  assert.equal(grouped.groups[1].rows.length,1);
  assert.equal(grouped.groups[15].rows.length,0);
  assert.equal(groupAttendance([],rows).outside.length,5);
});

test('attendance uses only eligible marks and counts conducted lectures separately', () => {
  const day = '2026-09-03';
  const entries = ['present','absent','leave','cancelled','notMarked'].map((status) => ({ day,status,state:'conducted' }));
  entries.push({ day:'2026-09-10',status:'absent',state:'conducted' });
  entries.push({ day,status:'notMarked',state:'scheduled' });
  assert.deepEqual(attendanceSummary(entries,day),{ conducted:4,attended:1,missed:1,leave:1,rate:50 });
  assert.equal(attendanceSummary([{ day,status:'leave' }],day).rate,null);
  const future = attendanceHistory([{ id:'lecture',day:'2026-09-10',state:'cancelled',slot:1 }],
    [{ id:'lecture',day:'2026-09-10',status:'absent' }],day);
  assert.equal(future[0].status,'notMarked');
});
