/**
 * database.js - IndexedDB 存储层
 * Simple Notes 笔记系统
 */

const DB_NAME = 'SimpleNotesDB';
const DB_VERSION = 1;
const STORE_NAME = 'notes';

let db = null;

function openDB() {
  return new Promise((resolve, reject) => {
    if (db) { resolve(db); return; }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const database = e.target.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        const store = database.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
        store.createIndex('tags', 'tags', { unique: false, multiEntry: true });
      }
    };
    req.onsuccess = (e) => { db = e.target.result; resolve(db); };
    req.onerror = (e) => reject(e.target.error);
  });
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

async function getAllNotes() {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).index('updatedAt').getAll();
    req.onsuccess = () => {
      // Sort descending by updatedAt
      resolve(req.result.sort((a, b) => b.updatedAt - a.updatedAt));
    };
    req.onerror = () => reject(req.error);
  });
}

async function getNote(id) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const req = database.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

async function saveNote(note) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const req = database.transaction(STORE_NAME, 'readwrite').objectStore(STORE_NAME).put(note);
    req.onsuccess = () => resolve(note);
    req.onerror = () => reject(req.error);
  });
}

async function deleteNote(id) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const req = database.transaction(STORE_NAME, 'readwrite').objectStore(STORE_NAME).delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function createNote() {
  const now = Date.now();
  const note = {
    id: generateId(),
    title: 'Untitled Note',
    content: '',
    tags: [],
    createdAt: now,
    updatedAt: now,
  };
  return saveNote(note);
}
