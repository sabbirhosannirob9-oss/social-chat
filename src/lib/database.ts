const DB_NAME = 'connect-local';
const DB_VERSION = 1;
const STORE_NAME = 'messages';

export interface LocalMessage {
  id: string;
  peer_id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, {
          keyPath: 'id'
        });

        store.createIndex('peer_id', 'peer_id', {
          unique: false
        });

        store.createIndex('created_at', 'created_at', {
          unique: false
        });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveMessage(
  message: LocalMessage
): Promise<void> {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');

    transaction.objectStore(STORE_NAME).put(message);

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

export async function getMessages(
  peerId: string
): Promise<LocalMessage[]> {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const request = transaction
      .objectStore(STORE_NAME)
      .index('peer_id')
      .getAll(peerId);

    request.onsuccess = () => {
      db.close();

      const messages = (request.result as LocalMessage[])
        .sort((a, b) =>
          new Date(a.created_at).getTime() -
          new Date(b.created_at).getTime()
        );

      resolve(messages);
    };

    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
}

export async function deleteExpiredMessages(): Promise<void> {
  const db = await openDatabase();
  const expiryTime = Date.now() - 24 * 60 * 60 * 1000;

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.openCursor();

    request.onsuccess = () => {
      const cursor = request.result;

      if (cursor) {
        const message = cursor.value as LocalMessage;

        if (
          new Date(message.created_at).getTime() < expiryTime
        ) {
          cursor.delete();
        }

        cursor.continue();
      }
    };
transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

export async function clearChatHistory(
  peerId: string
): Promise<void> {
  const messages = await getMessages(peerId);
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);

    for (const message of messages) {
      store.delete(message.id);
    }

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

