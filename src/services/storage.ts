import { COLOMBIA_CITIES, DEFAULT_STATE, VALID_BLOCK_IDS } from '../data/defaults';
import type { BlockId, MediaRecord, MediaRegistry, PortalState, TextKey, VersionSnapshot } from '../types';

const DB_NAME = 'TeoriaDelCalorCMS_DB';
const DB_VERSION = 2;
const LS_STATE_KEY = 'teoria_calor_cms_state_v7';

let dbInstance: IDBDatabase | null = null;

export function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

export function formatMB(bytes: number): string {
  if (!bytes) return '0.00 MB';
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

export function nowTimeStr(): string {
  return new Date().toLocaleTimeString('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function openDB(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      if (dbInstance) return resolve(dbInstance);
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = (e.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains('appState')) db.createObjectStore('appState');
        if (!db.objectStoreNames.contains('mediaFiles')) db.createObjectStore('mediaFiles');
        if (!db.objectStoreNames.contains('versions')) db.createObjectStore('versions');
      };
      req.onsuccess = (e) => {
        dbInstance = (e.target as IDBOpenDBRequest).result;
        resolve(dbInstance);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function idbPut(storeName: string, key: string, val: unknown): Promise<boolean> {
  const db = await openDB();
  return new Promise((resolve) => {
    if (!db) return resolve(false);
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(val, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function idbGet<T = unknown>(storeName: string, key: string): Promise<T | null> {
  const db = await openDB();
  return new Promise((resolve) => {
    if (!db) return resolve(null);
    try {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function idbGetAllEntries<T = unknown>(storeName: string): Promise<Array<[string, T]>> {
  const db = await openDB();
  return new Promise((resolve) => {
    if (!db) return resolve([]);
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const out: Array<[string, T]> = [];
      const req = store.openCursor();
      req.onsuccess = (e) => {
        const cursor = (e.target as IDBRequest<IDBCursorWithValue | null>).result;
        if (cursor) {
          out.push([String(cursor.key), cursor.value as T]);
          cursor.continue();
        } else {
          resolve(out);
        }
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function idbDelete(storeName: string, key: string): Promise<boolean> {
  const db = await openDB();
  return new Promise((resolve) => {
    if (!db) return resolve(false);
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export function sanitizeState(incoming: unknown): PortalState {
  const merged = deepClone(DEFAULT_STATE);
  if (!incoming || typeof incoming !== 'object') return merged;
  const src = incoming as Record<string, unknown>;

  if (Array.isArray(src.order) && src.order.length > 0) {
    const mapped: BlockId[] = [];
    src.order.forEach((rawKey) => {
      const k = rawKey === 'antidote' ? 'antidoto' : String(rawKey);
      if ((VALID_BLOCK_IDS as string[]).includes(k) && !mapped.includes(k as BlockId)) {
        mapped.push(k as BlockId);
      }
    });
    VALID_BLOCK_IDS.forEach((k) => {
      if (!mapped.includes(k)) mapped.push(k);
    });
    merged.order = mapped;
  }

  if (src.visible && typeof src.visible === 'object') {
    const visObj = src.visible as Record<string, unknown>;
    VALID_BLOCK_IDS.forEach((k) => {
      const legacyVal = k === 'antidoto' ? visObj.antidote : undefined;
      const val = typeof visObj[k] === 'boolean' ? visObj[k] : legacyVal;
      if (typeof val === 'boolean') merged.visible[k] = val;
    });
  }

  if (typeof src.activeCityId === 'string' && COLOMBIA_CITIES.some((c) => c.id === src.activeCityId)) {
    merged.activeCityId = src.activeCityId;
  }
  if (src.mapMode === 'ir' || src.mapMode === 'sat') {
    merged.mapMode = src.mapMode;
  }
  if (typeof src.logoRemoveWhite === 'boolean') {
    merged.logoRemoveWhite = src.logoRemoveWhite;
  }

  if (Array.isArray(src.expedientes) && src.expedientes.length > 0) {
    merged.expedientes = src.expedientes.map((raw, i) => {
      const e = (raw || {}) as Record<string, unknown>;
      const statusStr = String(e.status || 'PRÓXIMAMENTE');
      const status =
        statusStr === 'ACTIVO' || statusStr === 'CLASIFICADO' || statusStr === 'PRÓXIMAMENTE'
          ? statusStr
          : 'PRÓXIMAMENTE';
      return {
        code: typeof e.code === 'string' && e.code ? e.code : `EXP-${String(i + 1).padStart(3, '0')}`,
        folder: e.folder === 'B' ? 'B' : 'A',
        status,
        duration: typeof e.duration === 'string' && e.duration ? e.duration : e.folder === 'B' ? '00:10' : '00:50',
        loss: Number(e.loss) || 80,
        title: typeof e.title === 'string' && e.title ? e.title : `Expediente ${i + 1}`,
        summary: typeof e.summary === 'string' ? e.summary : typeof e.script === 'string' ? e.script : '',
      };
    });
  }

  if (src.texts && typeof src.texts === 'object') {
    const textsObj = src.texts as Record<string, unknown>;
    (Object.keys(merged.texts) as TextKey[]).forEach((k) => {
      if (typeof textsObj[k] === 'string') {
        merged.texts[k] = textsObj[k] as string;
      }
    });
  }

  return merged;
}

export async function persistPortalState(state: PortalState): Promise<void> {
  try {
    localStorage.setItem(LS_STATE_KEY, JSON.stringify({ state, savedAt: Date.now() }));
  } catch {
    // Silent in restricted storage modes
  }
  await idbPut('appState', 'current', state);
}

export async function loadInitialStorage(): Promise<{
  state: PortalState;
  versions: VersionSnapshot[];
  media: MediaRegistry;
}> {
  await openDB();
  let loadedState = await idbGet<unknown>('appState', 'current');
  if (!loadedState) {
    try {
      const raw = localStorage.getItem(LS_STATE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        loadedState = parsed.state || parsed;
      }
    } catch {
      // Ignore parse errors
    }
  }
  const state = loadedState ? sanitizeState(loadedState) : deepClone(DEFAULT_STATE);

  const loadedVers = await idbGet<VersionSnapshot[]>('versions', 'list');
  const versions = Array.isArray(loadedVers) ? loadedVers : [];

  const media: MediaRegistry = {};
  const entries = await idbGetAllEntries<MediaRecord>('mediaFiles');
  for (const [id, rec] of entries) {
    if (rec && rec.blob) {
      media[id] = {
        ...rec,
        objectUrl: URL.createObjectURL(rec.blob),
      };
    }
  }

  return { state, versions, media };
}

export async function persistVersions(versions: VersionSnapshot[]): Promise<void> {
  await idbPut('versions', 'list', versions);
}

export function stripWhiteBackgroundFromBlob(blob: Blob): Promise<Blob> {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const ctx = c.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          resolve(blob);
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, c.width, c.height);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          if (r > 235 && g > 235 && b > 235) {
            d[i + 3] = 0;
          } else if (r > 215 && g > 215 && b > 215) {
            const avg = (r + g + b) / 3;
            d[i + 3] = Math.round(((235 - avg) / 20) * 255);
          }
        }
        ctx.putImageData(imgData, 0, 0);
        c.toBlob((outBlob) => {
          URL.revokeObjectURL(url);
          resolve(outBlob || blob);
        }, 'image/png');
      } catch {
        URL.revokeObjectURL(url);
        resolve(blob);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(blob);
    };
    img.src = url;
  });
}

export function blobToDataURL(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

export function dataURLToBlob(dataUrl: string): Blob {
  const [meta, b64] = dataUrl.split(',');
  const mime = (meta.match(/:(.*?);/) || [])[1] || 'image/png';
  const bin = atob(b64);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Blob([u8], { type: mime });
}

export function downloadTextFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
