import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attachmentMetadata, verifyAttachment } from '../../utils/attachments.mjs';
import { isDateRangeLocked, overlappingDateRange, savedDateRanges } from '../../utils/academicLocks.mjs';

const bytes = (text) => new TextEncoder().encode(text);

test('attachment validation checks the filename and payload before accepting it', () => {
  assert.deepEqual(verifyAttachment('project.PDF',bytes('%PDF-1.7')), { name:'project.PDF',mime:'application/pdf' });
  assert.equal(verifyAttachment('notes.txt',bytes('Campus notes\n✓')).mime,'text/plain');
  assert.equal(verifyAttachment('photo.jpeg',Uint8Array.from([255,216,255,0])).mime,'image/jpeg');
  assert.throws(() => verifyAttachment('data.txt',Uint8Array.from([255,0,1])),/contents/);
  assert.throws(() => verifyAttachment('project.pdf',bytes('Some text')),/contents/);
  assert.throws(() => attachmentMetadata('assignment.pdf.exe'),/supported/);
  assert.throws(() => attachmentMetadata('../file.pdf'),/supported/);
  const name = attachmentMetadata('a'.repeat(200) + '.pdf').name;
  assert.equal(name.length,160);
  assert.match(name,/[.]pdf$/);
});

test('zip-encoded Office files need the appropriate package members', () => {
  const names = ['[Content_Types].xml','word/document.xml'];
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50);
  const directory = Buffer.concat(names.map((name) => {
    const header = Buffer.alloc(46);
    header.writeUInt32LE(0x02014b50);
    header.writeUInt16LE(name.length,28);
    return Buffer.concat([header,Buffer.from(name)]);
  }));
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(names.length,8);
  end.writeUInt16LE(names.length,10);
  end.writeUInt32LE(directory.length,12);
  end.writeUInt32LE(local.length,16);
  const payload = Buffer.concat([local,directory,end]);
  assert.match(verifyAttachment('report.docx',payload).mime,/wordprocessingml/);
  assert.equal(verifyAttachment('submission.zip',payload).mime,'application/zip');
  assert.throws(() => verifyAttachment('slides.pptx',payload),/contents/);
  assert.throws(() => verifyAttachment('invalid.zip',local),/contents/);
});

test('academic date windows include endpoints and exclude inactive gaps', () => {
  const current = { start:'2026-11-01', end:'2026-11-04',active:true,ranges:{
    '2':{ start:'2026-11-12',end:'2026-11-18',active:true },
    '3':{ start:'2026-11-22',end:'2026-11-25',active:false },
  } };
  assert.deepEqual(savedDateRanges(current).map((row) => row.slot),['1','2','3']);
  assert.equal(isDateRangeLocked(current,'2026-11-04'),true);
  assert.equal(isDateRangeLocked(current,'2026-11-18'),true);
  assert.equal(isDateRangeLocked(current,'2026-11-05'),false);
  assert.equal(isDateRangeLocked(current,'2026-11-22'),false);
  assert.equal(overlappingDateRange(current,'4',{ start:'2026-11-18',end:'2026-11-20',active:true }).slot,'2');
  assert.equal(overlappingDateRange(current,'2',current.ranges['2']),undefined);
});
