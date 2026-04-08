/**
 * app.js - Simple Notes 主应用逻辑
 * 功能：笔记 CRUD、Markdown 实时预览、标签管理、全文搜索、导出 ZIP
 */

// ======== State ========
let allNotes = [];
let currentNoteId = null;
let activeTag = null;
let searchQuery = '';
let splitMode = 'both'; // 'editor' | 'preview' | 'both'
let autoSaveTimer = null;

// ======== DOM refs ========
const notesList = document.getElementById('notesList');
const notesCount = document.getElementById('notesCount');
const noteTitle = document.getElementById('noteTitle');
const markdownEditor = document.getElementById('markdownEditor');
const markdownPreview = document.getElementById('markdownPreview');
const searchInput = document.getElementById('searchInput');
const tagsList = document.getElementById('tagsList');
const tagInput = document.getElementById('tagInput');
const charCount = document.getElementById('charCount');
const lastSaved = document.getElementById('lastSaved');
const editorContent = document.querySelector('.editor-content');
const editorSection = document.getElementById('editorSection');
const previewSection = document.getElementById('previewSection');
const confirmModal = document.getElementById('confirmModal');

// ======== Init ========
async function init() {
  allNotes = await getAllNotes();
  renderNotesList();
  renderTagsBar();
  if (allNotes.length > 0) openNote(allNotes[0].id);
  bindEvents();
}

// ======== Render Notes List ========
function renderNotesList() {
  let notes = allNotes;

  // Filter by active tag
  if (activeTag) {
    notes = notes.filter(n => n.tags && n.tags.includes(activeTag));
  }

  // Filter by search
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    notes = notes.filter(n =>
      n.title.toLowerCase().includes(q) ||
      n.content.toLowerCase().includes(q) ||
      (n.tags || []).some(t => t.toLowerCase().includes(q))
    );
  }

  notesCount.textContent = `${notes.length} note${notes.length !== 1 ? 's' : ''}`;

  if (notes.length === 0) {
    notesList.innerHTML = `<div class="empty-state"><i class="fas fa-sticky-note"></i><p>${searchQuery || activeTag ? 'No matching notes.' : 'No notes yet. Create your first note!'}</p></div>`;
    return;
  }

  notesList.innerHTML = notes.map(n => {
    const active = n.id === currentNoteId ? ' active' : '';
    const date = new Date(n.updatedAt).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    const preview = n.content.split('\n').find(l => l.trim()) || '';
    const tagsHtml = (n.tags || []).map(t => `<span class="note-item-tag">${escHtml(t)}</span>`).join('');
    return `<div class="note-item${active}" data-id="${n.id}">
      <div class="note-item-title">${escHtml(n.title || 'Untitled')}</div>
      <div class="note-item-meta">
        <span>${escHtml(preview.slice(0, 40) || '...')}</span>
        <span>${date}</span>
      </div>
      ${tagsHtml ? `<div class="note-item-tags">${tagsHtml}</div>` : ''}
    </div>`;
  }).join('');
}

// ======== Render Tags Bar ========
function renderTagsBar() {
  const allTags = [...new Set(allNotes.flatMap(n => n.tags || []))].sort();
  if (allTags.length === 0) { tagsList.innerHTML = ''; return; }
  tagsList.innerHTML = allTags.map(t =>
    `<span class="tag-pill${t === activeTag ? ' active' : ''}" data-tag="${escHtml(t)}">${escHtml(t)}</span>`
  ).join('');
}

// ======== Open Note ========
async function openNote(id) {
  currentNoteId = id;
  const note = allNotes.find(n => n.id === id) || await getNote(id);
  if (!note) return;

  noteTitle.value = note.title || '';
  markdownEditor.value = note.content || '';
  updatePreview();
  updateCharCount();
  lastSaved.textContent = 'Saved';
  renderNotesList();
}

// ======== Update Preview ========
function updatePreview() {
  markdownPreview.innerHTML = renderMarkdown(markdownEditor.value);
}

// ======== Auto Save ========
function scheduleAutoSave() {
  clearTimeout(autoSaveTimer);
  lastSaved.textContent = 'Unsaved...';
  autoSaveTimer = setTimeout(saveCurrentNote, 800);
}

async function saveCurrentNote() {
  if (!currentNoteId) return;
  const note = allNotes.find(n => n.id === currentNoteId);
  if (!note) return;

  note.title = noteTitle.value.trim() || (markdownEditor.value.split('\n')[0].replace(/^#+\s*/, '').trim()) || 'Untitled';
  note.content = markdownEditor.value;
  note.updatedAt = Date.now();

  await saveNote(note);
  const idx = allNotes.findIndex(n => n.id === note.id);
  if (idx !== -1) allNotes[idx] = note;
  // Re-sort
  allNotes.sort((a, b) => b.updatedAt - a.updatedAt);

  lastSaved.textContent = 'Saved ' + new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  renderNotesList();
  renderTagsBar();
}

// ======== Tag Operations ========
function addTagToCurrentNote(tagStr) {
  if (!currentNoteId) return;
  const note = allNotes.find(n => n.id === currentNoteId);
  if (!note) return;

  const newTags = tagStr.split(',').map(t => t.trim().toLowerCase()).filter(t => t && !note.tags.includes(t));
  if (newTags.length === 0) return;
  note.tags = [...(note.tags || []), ...newTags];
  saveNote(note);
  renderTagsBar();
  renderNotesList();
}

// ======== Export ZIP (pure JS) ========
async function exportNotes() {
  const notes = allNotes;
  if (notes.length === 0) { alert('No notes to export.'); return; }

  // Build a simple ZIP manually using JSZip-like approach via data URIs
  // Since we have no CDN here, we'll do multi-file export as a single .md bundle
  const content = notes.map(n => {
    const header = `# ${n.title}\n\nTags: ${(n.tags || []).join(', ')}\nCreated: ${new Date(n.createdAt).toLocaleString('zh-CN')}\nUpdated: ${new Date(n.updatedAt).toLocaleString('zh-CN')}\n\n---\n\n`;
    return header + n.content;
  }).join('\n\n---\n\n');

  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `simple-notes-export-${new Date().toISOString().slice(0,10)}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ======== Helpers ========
function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function updateCharCount() {
  const len = markdownEditor.value.length;
  charCount.textContent = `${len} character${len !== 1 ? 's' : ''}`;
}

function setSplitMode(mode) {
  splitMode = mode;
  editorContent.className = 'editor-content split-' + mode;
  document.querySelectorAll('.split-btn').forEach(b => b.classList.toggle('active', b.dataset.split === mode));

  if (mode === 'editor') {
    editorSection.classList.add('active');
    previewSection.classList.remove('active');
  } else if (mode === 'preview') {
    editorSection.classList.remove('active');
    previewSection.classList.add('active');
  } else {
    editorSection.classList.add('active');
    previewSection.classList.add('active');
  }
}

// ======== Events ========
function bindEvents() {
  // New note
  document.getElementById('newNoteBtn').addEventListener('click', async () => {
    const note = await createNote();
    allNotes.unshift(note);
    renderNotesList();
    renderTagsBar();
    openNote(note.id);
    noteTitle.focus();
  });

  // Export
  document.getElementById('exportBtn').addEventListener('click', exportNotes);

  // Save button
  document.getElementById('saveNoteBtn').addEventListener('click', saveCurrentNote);

  // Delete button
  document.getElementById('deleteNoteBtn').addEventListener('click', () => {
    if (!currentNoteId) return;
    confirmModal.classList.add('open');
  });

  document.getElementById('cancelDelete').addEventListener('click', () => confirmModal.classList.remove('open'));
  document.getElementById('confirmDelete').addEventListener('click', async () => {
    confirmModal.classList.remove('open');
    if (!currentNoteId) return;
    await deleteNote(currentNoteId);
    allNotes = allNotes.filter(n => n.id !== currentNoteId);
    currentNoteId = null;
    noteTitle.value = '';
    markdownEditor.value = '';
    markdownPreview.innerHTML = '';
    lastSaved.textContent = '';
    renderNotesList();
    renderTagsBar();
    if (allNotes.length > 0) openNote(allNotes[0].id);
  });

  // Click note in list
  notesList.addEventListener('click', (e) => {
    const item = e.target.closest('.note-item');
    if (item) openNote(item.dataset.id);
  });

  // Editor input
  markdownEditor.addEventListener('input', () => {
    updatePreview();
    updateCharCount();
    scheduleAutoSave();
  });

  noteTitle.addEventListener('input', () => {
    if (!currentNoteId) return;
    const note = allNotes.find(n => n.id === currentNoteId);
    if (note) { note.title = noteTitle.value; scheduleAutoSave(); }
  });

  // Search
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value.trim();
    renderNotesList();
  });

  // Tags bar click
  tagsList.addEventListener('click', (e) => {
    const pill = e.target.closest('.tag-pill');
    if (!pill) return;
    const tag = pill.dataset.tag;
    activeTag = activeTag === tag ? null : tag;
    renderTagsBar();
    renderNotesList();
  });

  // Add tag
  document.getElementById('addTagBtn').addEventListener('click', () => {
    const val = tagInput.value.trim();
    if (val) { addTagToCurrentNote(val); tagInput.value = ''; }
  });
  tagInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { document.getElementById('addTagBtn').click(); }
  });

  // Tab switch
  document.getElementById('editTab').addEventListener('click', () => {
    setSplitMode('editor');
    document.getElementById('editTab').classList.add('active');
    document.getElementById('previewTab').classList.remove('active');
  });
  document.getElementById('previewTab').addEventListener('click', () => {
    setSplitMode('preview');
    document.getElementById('previewTab').classList.add('active');
    document.getElementById('editTab').classList.remove('active');
  });

  // Split controls
  document.querySelectorAll('.split-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      setSplitMode(btn.dataset.split);
      // Reset tabs when split is active
      document.getElementById('editTab').classList.remove('active');
      document.getElementById('previewTab').classList.remove('active');
    });
  });

  // Close modal on backdrop click
  confirmModal.addEventListener('click', (e) => {
    if (e.target === confirmModal) confirmModal.classList.remove('open');
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      saveCurrentNote();
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
      e.preventDefault();
      document.getElementById('newNoteBtn').click();
    }
  });
}

// ======== Bootstrap ========
setSplitMode('both');
init().catch(console.error);
