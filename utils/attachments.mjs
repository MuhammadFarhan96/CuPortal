const office = (type, part) => ({
  mime: 'application/vnd.openxmlformats-officedocument.' + type,
  format: 'zip',
  part,
});
const formats = {
  pdf: { mime: 'application/pdf', prefix: [37,80,68,70,45] },
  png: { mime: 'image/png', prefix: [137,80,78,71,13,10,26,10] },
  jpg: { mime: 'image/jpeg', prefix: [255,216,255] },
  jpeg: { mime: 'image/jpeg', prefix: [255,216,255] },
  txt: { mime: 'text/plain', format: 'text' },
  csv: { mime: 'text/csv', format: 'text' },
  zip: { mime: 'application/zip', format: 'zip' },
  docx: office('wordprocessingml.document', 'word/document.xml'),
  pptx: office('presentationml.presentation', 'ppt/presentation.xml'),
  xlsx: office('spreadsheetml.sheet', 'xl/workbook.xml'),
};

export const attachmentDescription = 'PDF, Word, PowerPoint, Excel, PNG, JPEG, text, CSV or ZIP';
export const attachmentMimes = Array.from(new Set(Object.values(formats).map((entry) => entry.mime)));

function fileFormat(name) {
  const file = String(name || '').trim();
  const extension = /\.([a-z0-9]+)$/i.exec(file)?.[1]?.toLowerCase();
  if (!file || /[\\/\u0000-\u001f\u007f]/.test(file) || !Object.hasOwn(formats, extension)) {
    throw new Error('Choose a supported attachment: ' + attachmentDescription + '.');
  }
  return { ...formats[extension], name: file.slice(0, 159 - extension.length) + (file.length > 160 ? '.' + extension : file.slice(159 - extension.length)) };
}

function archiveParts(bytes) {
  if (bytes.length < 22) return null;
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const first = view.getUint32(0,true);
  if (first !== 0x04034b50 && first !== 0x06054b50) return null;
  const minimum = Math.max(0,bytes.length - 65557);
  for (let end = bytes.length - 22; end >= minimum; end -= 1) {
    if (view.getUint32(end,true) !== 0x06054b50 || end + 22 + view.getUint16(end + 20,true) !== bytes.length) continue;
    const total = view.getUint16(end + 10,true);
    const directorySize = view.getUint32(end + 12,true);
    let offset = view.getUint32(end + 16,true);
    if (offset + directorySize !== end || view.getUint32(end + 4,true) !== 0 ||
      view.getUint16(end + 8,true) !== total || total > 6000) continue;
    const parts = new Set();
    for (let index = 0; index < total; index += 1) {
      if (offset + 46 > end || view.getUint32(offset,true) !== 0x02014b50) return null;
      const nameLength = view.getUint16(offset + 28,true);
      const next = offset + 46 + nameLength + view.getUint16(offset + 30,true) + view.getUint16(offset + 32,true);
      if (next > end || !nameLength) return null;
      if (nameLength <= 64) {
        parts.add(String.fromCharCode(...bytes.subarray(offset + 46,offset + 46 + nameLength)));
      }
      offset = next;
    }
    return offset === end ? parts : null;
  }
  return null;
}

export function attachmentMetadata(name) {
  const file = fileFormat(name);
  return { name: file.name, mime: file.mime };
}

export function verifyAttachment(name, bytes) {
  const file = fileFormat(name);
  let valid = false;
  if (file.prefix) valid = file.prefix.every((value,index) => bytes[index] === value);
  if (file.format === 'text') {
    try {
      new TextDecoder('utf-8',{ fatal:true }).decode(bytes);
      valid = bytes.length > 0 && bytes.every((value) => value >= 32 || [9,10,13].includes(value));
    } catch {
      valid = false;
    }
  }
  if (file.format === 'zip') {
    const parts = archiveParts(bytes);
    valid = Boolean(parts && (!file.part || (parts.has('[Content_Types].xml') && parts.has(file.part))));
  }
  if (!valid) throw new Error('The contents do not match the selected attachment type.');
  return { name: file.name, mime: file.mime };
}
