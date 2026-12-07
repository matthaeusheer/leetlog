/**
 * Firebase's own IndexedDB on neetcode.io (`firebaseLocalStorageDb`), read-only: the fallback for
 * the NeetCode token (#513) when the page made no API call since the content script loaded.
 */

const DB = "firebaseLocalStorageDb";
const STORE = "firebaseLocalStorage";

/** Every record of Firebase's store; none when it is missing or can't be read. Never creates it. */
export async function firebaseRecords(): Promise<unknown[]> {
  try {
    const known = await indexedDB.databases?.();
    if (known && !known.some((db) => db.name === DB)) return [];
  } catch {}
  return new Promise((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB);
    } catch {
      return resolve([]);
    }
    // Not there: abort, so Firebase's database is never created empty under its name.
    request.onupgradeneeded = () => request.transaction?.abort();
    request.onerror = () => resolve([]);
    request.onblocked = () => resolve([]);
    request.onsuccess = () => {
      const db = request.result;
      const done = (records: unknown[]) => {
        db.close();
        resolve(records);
      };
      try {
        if (!db.objectStoreNames.contains(STORE)) return done([]);
        const all = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
        all.onsuccess = () => done(Array.isArray(all.result) ? all.result : []);
        all.onerror = () => done([]);
      } catch {
        done([]);
      }
    };
  });
}
