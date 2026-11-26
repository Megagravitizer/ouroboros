import type { VideoEngine, VideoMode } from '~/lib/video/providers';

export type ClipStatus = 'queued' | 'in_progress' | 'completed' | 'failed';

export interface Clip {
  id: string;
  engine: VideoEngine;
  mode: VideoMode;
  model: string;
  prompt: string;
  status: ClipStatus;
  createdAt: number;
  requestId?: string;
  interactionId?: string;

  /** Public URL (Higgsfield) - Flow clips are stored as blobs instead. */
  remoteUrl?: string;
  blob?: Blob;
  parentId?: string;
  error?: string;
}

const DB_NAME = 'ouroboros-studio';
const STORE = 'clips';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();

  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = fn(tx.objectStore(STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadClips(): Promise<Clip[]> {
  try {
    const clips = await withStore<Clip[]>('readonly', (store) => store.getAll() as IDBRequest<Clip[]>);
    return clips.sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export async function saveClip(clip: Clip) {
  try {
    await withStore('readwrite', (store) => store.put(clip));
  } catch {
    // Storage blocked: the clip still lives in memory for this session.
  }
}

export async function deleteClip(id: string) {
  try {
    await withStore('readwrite', (store) => store.delete(id));
  } catch {
    // ignore
  }
}

export function base64ToBlob(data: string, mimeType: string): Blob {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return new Blob([bytes], { type: mimeType });
}

export function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
