/*
 * Attached files. They are kept apart from the rest of the CRM because
 * localStorage holds about 5 MB of text, and one photo can fill it.
 */

export const MAX_FILE = 10 * 1024 * 1024;

export interface FileStore {
  put: (id: string, file: Blob) => Promise<void>;
  get: (id: string) => Promise<Blob | null>;
  /** Deletes every file that is not in `keep` */
  tidy: (keep: Set<string>) => Promise<void>;
}

const TABLE = "files";
// Another tab may have stored a file but not yet saved the record that lists it
const FRESH = 10 * 60_000;

const settle = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const finish = (work: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    work.oncomplete = () => resolve();
    work.onerror = work.onabort = () => reject(work.error);
  });

export function browserFiles(name: string): FileStore {
  let opened: Promise<IDBDatabase> | undefined;
  const open = () => {
    opened ??= (async () => {
      const request = window.indexedDB.open(name, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(TABLE);
      return settle(request);
    })();
    // A refused first try should not block the next one
    opened.catch(() => (opened = undefined));
    return opened;
  };
  return {
    async put(id, file) {
      const work = (await open()).transaction(TABLE, "readwrite");
      work.objectStore(TABLE).put({ file, at: Date.now() }, id);
      await finish(work);
    },
    async get(id) {
      const work = (await open()).transaction(TABLE);
      const row = await settle(work.objectStore(TABLE).get(id));
      return row?.file ?? null;
    },
    async tidy(keep) {
      const work = (await open()).transaction(TABLE, "readwrite");
      const cursor = work.objectStore(TABLE).openCursor();
      cursor.onsuccess = () => {
        const row = cursor.result;
        if (!row) return;
        if (!keep.has(String(row.key)) && Date.now() - row.value.at > FRESH)
          row.delete();
        row.continue();
      };
      await finish(work);
    },
  };
}

export const fileSize = (bytes: number) =>
  bytes < 1024
    ? `${bytes} B`
    : bytes < 1024 * 1024
      ? `${Math.round(bytes / 1024)} KB`
      : `${Number((bytes / 1024 / 1024).toFixed(1))} MB`;
