export const MAX_FILE_BYTES = 3 * 1024 * 1024;
export const CHUNK_BYTES = 512 * 1024;

export function splitBytes(bytes) {
  if (!Number.isInteger(bytes.length) || bytes.length < 1 || bytes.length > MAX_FILE_BYTES) {
    throw new Error('Choose a file between 1 byte and 3 MB.');
  }
  const chunks = [];
  for (let offset = 0; offset < bytes.length; offset += CHUNK_BYTES) chunks.push(bytes.slice(offset, offset + CHUNK_BYTES));
  return chunks;
}

export function joinBytes(chunks, size) {
  if (!Number.isInteger(size) || size < 1 || size > MAX_FILE_BYTES || chunks.length !== Math.ceil(size / CHUNK_BYTES)) {
    throw new Error('The file has missing or unexpected chunks.');
  }
  const output = new Uint8Array(size);
  chunks.forEach((part, index) => {
    const offset = index * CHUNK_BYTES;
    if (part.length !== Math.min(CHUNK_BYTES, size - offset)) throw new Error('A file chunk has an unexpected size.');
    output.set(part, offset);
  });
  return output;
}
