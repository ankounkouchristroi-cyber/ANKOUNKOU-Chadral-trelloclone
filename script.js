'use strict';

const STORAGE_KEY = 'kanban_v1';

let columns = [];
let draggedCard = null;

const $ = (id) => document.getElementById(id);
const board = $('board');

function generateId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(col =>
      col && typeof col.id === 'string' && Array.isArray(col.cards)
    );
  } catch (e) {
    console.warn('Erreur lecture localStorage :', e);
    return [];
  }
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(columns));
  } catch (e) {
    console.warn('Erreur écriture localStorage :', e);
  }
}

function escapeHTML(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function getColumnById(id) {
  return columns.find(c => c.id === id);
}

function getCardById(cardId) {
  for (const col of columns) {
    const card = col.cards.find(c => c.id === cardId);
    if (card) return { card, column: col };
  }
  return null;
}

function renderBoard() {
  if (columns.length === 0) {
    board.innerHTML = '<p class="empty-board">Aucune colonne. Cliquez sur "Nouvelle colonne" pour commencer.</p>';
    return;
  }

  board.innerHTML = columns.map(col => `
    <div class="column" data-column-id="${col.id}">
      <div class="column-header">
        <span class="column-title" data-action="rename" data-column-id="${col.id}">${escapeHTML(col.title)}</span>
        <div class="column-actions">
          <button class="icon-btn danger" data-action="delete-column" data-column-id="${col.id}">Supprimer</button>
        </div>
      </div>

      <div class="cards" data-column-id="${col.id}">
        ${col.cards.map(card => `
          <div class="card" draggable="true" data-card-id="${card.id}" data-column-id="${col.id}">
            <div>${escapeHTML(card.text)}</div>
            <div class="card-actions">
              <button class="icon-btn" data-action="edit-card" data-card-id="${card.id}">Modifier</button>
              <button class="icon-btn danger" data-action="delete-card" data-card-id="${card.id}">Supprimer</button>
            </div>
          </div>
        `).join('')}
      </div>

      <button class="add-card-btn" data-action="add-card" data-column-id="${col.id}">+ Ajouter une carte</button>
    </div>
  `).join('');

  bindBoardEvents();
}

function bindBoardEvents() {
  board.querySelectorAll('.card').forEach(cardEl => {
    cardEl.addEventListener('dragstart', handleDragStart);
    cardEl.addEventListener('dragend', handleDragEnd);
  });

  board.querySelectorAll('.cards').forEach(cardsEl => {
    cardsEl.addEventListener('dragover', handleDragOver);
    cardsEl.addEventListener('drop', handleDrop);
  });

  board.querySelectorAll('[data-action]').forEach(btn => {
    btn.addEventListener('click', handleAction);
  });
}

function handleAction(e) {
  const action = e.currentTarget.dataset.action;
  const columnId = e.currentTarget.dataset.columnId;
  const cardId = e.currentTarget.dataset.cardId;

  if (action === 'add-card') {
    showAddCardForm(columnId);
  } else if (action === 'delete-column') {
    deleteColumn(columnId);
  } else if (action === 'rename') {
    renameColumn(columnId);
  } else if (action === 'edit-card') {
    editCard(cardId);
  } else if (action === 'delete-card') {
    deleteCard(cardId);
  }
}

function showAddCardForm(columnId) {
  const column = board.querySelector(`[data-column-id="${columnId}"] .cards`);
  if (!column) return;

  const addBtn = board.querySelector(`[data-action="add-card"][data-column-id="${columnId}"]`);
  if (!addBtn) return;

  const form = document.createElement('div');
  form.className = 'add-card-form';
  form.innerHTML = `
    <textarea placeholder="Décrire la carte..." autofocus></textarea>
    <div class="form-buttons">
      <button class="submit-btn" type="button">Ajouter</button>
      <button class="cancel-btn" type="button">Annuler</button>
    </div>
  `;

  addBtn.replaceWith(form);
  const textarea = form.querySelector('textarea');
  textarea.focus();

  const submit = () => {
    const text = textarea.value.trim();
    if (!text) return;
    addCard(columnId, text);
  };

  form.querySelector('.submit-btn').addEventListener('click', submit);
  form.querySelector('.cancel-btn').addEventListener('click', () => renderBoard());
  textarea.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
    if (e.key === 'Escape') renderBoard();
  });
}

function addColumn() {
  const title = prompt('Nom de la colonne :', 'Nouvelle colonne');
  if (!title || !title.trim()) return;
  columns.push({
    id: generateId(),
    title: title.trim(),
    cards: [],
  });
  saveData();
  renderBoard();
}

function renameColumn(columnId) {
  const col = getColumnById(columnId);
  if (!col) return;
  const title = prompt('Renommer la colonne :', col.title);
  if (!title || !title.trim()) return;
  col.title = title.trim();
  saveData();
  renderBoard();
}

function deleteColumn(columnId) {
  const col = getColumnById(columnId);
  if (!col) return;
  if (col.cards.length > 0 && !confirm(`Supprimer la colonne "${col.title}" et ses ${col.cards.length} carte(s) ?`)) {
    return;
  }
  columns = columns.filter(c => c.id !== columnId);
  saveData();
  renderBoard();
}

function addCard(columnId, text) {
  const col = getColumnById(columnId);
  if (!col) return;
  col.cards.push({
    id: generateId(),
    text,
  });
  saveData();
  renderBoard();
}

function editCard(cardId) {
  const result = getCardById(cardId);
  if (!result) return;
  const { card } = result;
  const newText = prompt('Modifier la carte :', card.text);
  if (!newText || !newText.trim()) return;
  card.text = newText.trim();
  saveData();
  renderBoard();
}

function deleteCard(cardId) {
  for (const col of columns) {
    const index = col.cards.findIndex(c => c.id === cardId);
    if (index !== -1) {
      col.cards.splice(index, 1);
      saveData();
      renderBoard();
      return;
    }
  }
}

function handleDragStart(e) {
  draggedCard = e.currentTarget;
  e.currentTarget.classList.add('dragging');
  e.dataTransfer.setData('text/plain', e.currentTarget.dataset.cardId);
  e.dataTransfer.effectAllowed = 'move';
}

function handleDragEnd(e) {
  e.currentTarget.classList.remove('dragging');
  board.querySelectorAll('.column.drag-over').forEach(el => el.classList.remove('drag-over'));
  board.querySelectorAll('.cards.drag-over').forEach(el => el.classList.remove('drag-over'));
  draggedCard = null;
}

function handleDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';

  const cardsEl = e.currentTarget;
  const columnEl = cardsEl.closest('.column');
  if (columnEl) columnEl.classList.add('drag-over');
}

function handleDrop(e) {
  e.preventDefault();

  const cardsEl = e.currentTarget;
  const targetColumnId = cardsEl.dataset.columnId;
  const cardId = e.dataTransfer.getData('text/plain');

  if (!cardId) return;

  const result = getCardById(cardId);
  if (!result) return;

  const { card, column: sourceColumn } = result;
  const targetColumn = getColumnById(targetColumnId);
  if (!targetColumn) return;

  sourceColumn.cards = sourceColumn.cards.filter(c => c.id !== cardId);

  const targetCard = e.target.closest('.card');
  if (targetCard && targetCard.dataset.cardId !== cardId) {
    const targetIndex = targetColumn.cards.findIndex(c => c.id === targetCard.dataset.cardId);
    targetColumn.cards.splice(targetIndex, 0, card);
  } else {
    targetColumn.cards.push(card);
  }

  saveData();
  renderBoard();
}

$('addColumnBtn').addEventListener('click', addColumn);

function init() {
  columns = loadData();
  renderBoard();
}

init();