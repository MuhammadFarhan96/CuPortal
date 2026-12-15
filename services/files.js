import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { CryptoDigestAlgorithm, digest } from 'expo-crypto';
import { fromByteArray, toByteArray } from 'base64-js';
import { deleteDoc, getDoc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { academicUid, db } from './firebase';
import { newId, put, readList, ref } from './records';
import { CHUNK_BYTES, joinBytes, MAX_FILE_BYTES, splitBytes } from '../utils/chunks.mjs';
import { attachmentMetadata, verifyAttachment } from '../utils/attachments.mjs';

export async function chooseFile() {
  const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
  if (picked.canceled) return null;
  const asset = picked.assets[0];
  const size = asset.size ?? new File(asset.uri).size;
  if (!size || size > MAX_FILE_BYTES) throw new Error('Choose a file between 1 byte and 3 MB.');
  attachmentMetadata(asset.name);
  return asset;
}

const hash = async (bytes) => Array.from(new Uint8Array(await digest(CryptoDigestAlgorithm.SHA256, bytes)),
  (byte) => byte.toString(16).padStart(2, '0')).join('');
const chunkPath = (id, index) => 'files/' + id + '/chunks/' + String(index).padStart(2, '0');

export async function uploadFile(asset, scope, onProgress = () => {}) {
  if (!asset) return '';
  const local = new File(asset.uri);
  if (!local.size || local.size > MAX_FILE_BYTES) throw new Error('Choose a file between 1 byte and 3 MB.');
  const bytes = await local.bytes();
  const chunks = splitBytes(bytes);
  const attachment = verifyAttachment(asset.name,bytes);
  const id = newId('files');
  const path = 'files/' + id;
  const metadata = {
    owner: academicUid(), scope: scope.kind, scopeId: scope.id, anchor: scope.anchor,
    ...attachment,
    size: bytes.length, count: chunks.length, sha256: await hash(bytes),
    status: 'uploading', createdAt: serverTimestamp(),
  };
  await put(path, metadata);
  try {
    for (let i = 0; i < chunks.length; i += 1) {
      await put(chunkPath(id, i), { index: i, data: fromByteArray(chunks[i]) });
      onProgress((i + 1) / (chunks.length + 1));
    }
    // Visibility begins when the parent academic record points to this ready file.
    await updateDoc(ref(path), { status: 'ready' });
    onProgress(1);
    return id;
  } catch (error) {
    await deleteFile(id).catch(() => {});
    throw error;
  }
}

export async function downloadFile(id) {
  const metadata = (await getDoc(ref('files/' + id))).data();
  if (metadata?.status !== 'ready') throw new Error('The file is unavailable.');
  if (metadata.count !== Math.ceil(metadata.size / CHUNK_BYTES) || metadata.size > MAX_FILE_BYTES) {
    throw new Error('The file metadata is invalid.');
  }
  const chunks = await Promise.all(Array.from({ length: metadata.count }, async (_, index) => {
    const entry = (await getDoc(ref(chunkPath(id, index)))).data();
    if (entry?.index !== index) throw new Error('A file chunk is missing.');
    return toByteArray(entry.data);
  }));
  const bytes = joinBytes(chunks, metadata.size);
  if (await hash(bytes) !== metadata.sha256) throw new Error('The file failed its integrity check.');
  const attachment = verifyAttachment(metadata.name,bytes);
  const name = metadata.name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '') || 'download';
  const local = new File(Paths.cache, id + '-' + name);
  local.create({ overwrite: true });
  try {
    local.write(bytes);
    if (!(await Sharing.isAvailableAsync())) throw new Error('File sharing is unavailable on this device.');
    await Sharing.shareAsync(local.uri, { mimeType: attachment.mime, dialogTitle: attachment.name });
  } finally {
    if (local.exists) local.delete();
  }
}

export async function deleteFile(id) {
  if (!id) return;
  const fileRef = ref('files/' + id);
  if (!(await getDoc(fileRef)).exists()) return;
  await updateDoc(fileRef, { status: 'deleting' });
  const batch = writeBatch(db);
  // Paths are deterministic. Deleting a missing chunk is harmless.
  const metadata = (await getDoc(fileRef)).data();
  for (let i = 0; i < metadata.count; i += 1) batch.delete(ref(chunkPath(id, i)));
  await batch.commit();
  await deleteDoc(fileRef);
}

export async function cleanUploads(uid) {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const candidates = await readList('files', [['owner', '==', uid], ['createdAt', '<', cutoff]]);
  let cleaned = 0;
  for (const file of candidates) {
    const link = file.scope === 'leave' ? 'leaves/' + file.scopeId
      : 'offerings/' + file.scopeId + '/' + (file.scope === 'submission'
        ? 'assignments/' + file.anchor + '/submissions/' + file.owner
        : (file.scope === 'lecture' ? 'materials/' : 'assignments/') + file.anchor);
    if (file.status === 'ready') {
      const parent = await getDoc(ref(link));
      if (parent.data()?.fileId === file.id) continue;
    }
    await deleteFile(file.id);
    cleaned += 1;
  }
  return cleaned;
}
