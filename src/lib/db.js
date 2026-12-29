// The browser's own database keeps the PDF files and conversations.
// Passages and vectors are in Supabase (see vectorStore.js).
import { openDB } from 'idb';

const dbPromise = openDB('documind-files', 1, {
  upgrade(db) {
    db.createObjectStore('documents', { keyPath: 'id' }); // name, page count...
    db.createObjectStore('files'); // the PDF itself, by document id
    db.createObjectStore('chats', { keyPath: 'id' });
  },
});

const newestFirst = (field) => (a, b) => b[field] - a[field];

export async function saveDocument(doc, file) {
  const tx = (await dbPromise).transaction(['documents', 'files'], 'readwrite');
  await Promise.all([tx.objectStore('documents').put(doc), tx.objectStore('files').put(file, doc.id), tx.done]);
}

export async function deleteDocument(id) {
  const tx = (await dbPromise).transaction(['documents', 'files'], 'readwrite');
  await Promise.all([tx.objectStore('documents').delete(id), tx.objectStore('files').delete(id), tx.done]);
}

export const listDocuments = async () => (await (await dbPromise).getAll('documents')).sort(newestFirst('addedAt'));
export const updateDocument = async (doc) => (await dbPromise).put('documents', doc);
export const getFile = async (id) => (await dbPromise).get('files', id);

export const listChats = async () => (await (await dbPromise).getAll('chats')).sort(newestFirst('updatedAt'));
export const saveChat = async (chat) => (await dbPromise).put('chats', chat);
export const deleteChat = async (id) => (await dbPromise).delete('chats', id);
