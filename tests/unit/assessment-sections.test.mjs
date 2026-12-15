import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assessmentSections, markTotals } from '../../utils/assessmentSections.mjs';

test('theory and lab assessment categories preserve IDs and never overlap', () => {
  const theory = assessmentSections('theory');
  const lab = assessmentSections('lab');
  assert.deepEqual(theory.map(({ title,items }) => [title,items.length]),[
    ['Quizzes',4],['Theory Assignments',4],['Theory Examinations',2],
  ]);
  assert.deepEqual(lab.map(({ title,items }) => [title,items.map(({ id }) => id)]),[
    ['Lab Assignments',['labAssignment1','labAssignment2','labAssignment3','labAssignment4']],
    ['Lab Examinations',['labMidterm','labFinal']],
  ]);
  const ids = [...theory,...lab].flatMap((section) => section.items.map(({ id }) => id));
  assert.equal(new Set(ids).size,16);
});

test('category totals distinguish an awarded zero from missing marks', () => {
  const quizzes = assessmentSections('theory')[0].items;
  const marks = new Map([
    ['quiz1',{ obtained:8,maximum:10 }],
    ['quiz2',{ obtained:0,maximum:5 }],
    ['quiz3',{ maximum:50 }],
    ['labAssignment1',{ obtained:10,maximum:10 }],
  ]);
  assert.deepEqual(markTotals(quizzes,marks),{ obtained:8,maximum:15,published:2,percentage:53.3 });
  assert.deepEqual(markTotals(quizzes,new Map()),{ obtained:0,maximum:0,published:0,percentage:null });
});
