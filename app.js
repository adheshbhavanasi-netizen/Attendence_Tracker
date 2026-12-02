const STORAGE_KEY = 'taskflow_tasks_v1';
const FILTER_STORAGE_KEY = 'taskflow_filter_v1';
const VALID_FILTERS = new Set(['all', 'active', 'completed']);

const state = {
  tasks: [],
  filter: 'all',
  editingId: null,
  editError: '',
};

const elements = {
  taskForm: document.getElementById('task-form'),
  taskInput: document.getElementById('task-input'),
  formFeedback: document.getElementById('form-feedback'),
  taskList: document.getElementById('task-list'),
  emptyState: document.getElementById('empty-state'),
  emptyTitle: document.getElementById('empty-title'),
  emptyDescription: document.getElementById('empty-description'),
  totalCount: document.getElementById('total-count'),
  activeCount: document.getElementById('active-count'),
  completedCount: document.getElementById('completed-count'),
  filterSummary: document.getElementById('filter-summary'),
  clearCompletedBtn: document.getElementById('clear-completed-btn'),
  filterButtons: Array.from(document.querySelectorAll('[data-filter]')),
  navFilterButtons: Array.from(document.querySelectorAll('[data-nav-filter]')),
  currentDateLabel: document.getElementById('current-date-label'),
  srAnnouncer: document.getElementById('sr-announcer'),
};

function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `task_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item) =>
          item &&
          typeof item.id === 'string' &&
          typeof item.title === 'string' &&
          item.title.trim().length > 0
      )
      .map((item) => ({
        id: item.id,
        title: item.title.trim(),
        completed: Boolean(item.completed),
        createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
        updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
      }));
  } catch {
    return [];
  }
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tasks));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function loadFilter() {
  try {
    const saved = localStorage.getItem(FILTER_STORAGE_KEY);
    return saved && VALID_FILTERS.has(saved) ? saved : 'all';
  } catch {
    return 'all';
  }
}

function saveFilter(filter) {
  try {
    localStorage.setItem(FILTER_STORAGE_KEY, filter);
  } catch {
    // Ignore storage errors gracefully
  }
}

function announce(message) {
  if (!elements.srAnnouncer) return;
  elements.srAnnouncer.textContent = '';
  window.requestAnimationFrame(() => {
    elements.srAnnouncer.textContent = message;
  });
}

function formatDateHeading() {
  const now = new Date();
  const formatted = now.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
  if (elements.currentDateLabel) {
    elements.currentDateLabel.textContent = `${formatted} · Stay organized and focused.`;
  }
}

function formatTimestamp(ts) {
  const date = new Date(ts);
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function setFormError(message) {
  if (!elements.formFeedback || !elements.taskInput) return;
  elements.formFeedback.textContent = message;
  elements.taskInput.classList.toggle('has-error', Boolean(message));
}

function getFilteredTasks() {
  if (state.filter === 'active') {
    return state.tasks.filter((task) => !task.completed);
  }
  if (state.filter === 'completed') {
    return state.tasks.filter((task) => task.completed);
  }
  return state.tasks;
}

function updateSummaryAndControls(filteredCount) {
  const total = state.tasks.length;
  const completed = state.tasks.filter((t) => t.completed).length;
  const active = total - completed;

  elements.totalCount.textContent = String(total);
  elements.activeCount.textContent = String(active);
  elements.completedCount.textContent = String(completed);

  elements.clearCompletedBtn.disabled = completed === 0;

  const taskNoun = filteredCount === 1 ? 'task' : 'tasks';
  elements.filterSummary.textContent = `${filteredCount} ${taskNoun} shown`;

  elements.filterButtons.forEach((btn) => {
    const isCurrent = btn.dataset.filter === state.filter;
    btn.classList.toggle('is-active', isCurrent);
    btn.setAttribute('aria-pressed', String(isCurrent));
  });

  elements.navFilterButtons.forEach((btn) => {
    const isCurrent = btn.dataset.navFilter === state.filter;
    btn.classList.toggle('is-active', isCurrent);
  });
}

function updateEmptyState(filteredCount) {
  if (filteredCount > 0) {
    elements.emptyState.hidden = true;
    return;
  }

  elements.emptyState.hidden = false;

  if (state.tasks.length === 0) {
    elements.emptyTitle.textContent = 'No tasks yet';
    elements.emptyDescription.textContent =
      'Add your first task above to start organizing your day.';
  } else if (state.filter === 'active') {
    elements.emptyTitle.textContent = 'No active tasks';
    elements.emptyDescription.textContent =
      'All of your tasks are currently completed. Switch to All or add a new task.';
  } else if (state.filter === 'completed') {
    elements.emptyTitle.textContent = 'No completed tasks yet';
    elements.emptyDescription.textContent =
      'Mark a task as completed using its checkbox to see it listed here.';
  }
}

function createSvgIcon(pathD, viewBox = '0 0 16 16', width = 14, height = 14) {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');

  const path = document.createElementNS(svgNS, 'path');
  path.setAttribute('d', pathD);
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.75');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');

  svg.appendChild(path);
  return svg;
}

function createTaskRow(task) {
  const li = document.createElement('li');
  li.className = `task-row${task.completed ? ' is-completed' : ''}`;
  li.dataset.taskId = task.id;

  if (state.editingId === task.id) {
    const editForm = document.createElement('form');
    editForm.className = 'task-edit-form';
    editForm.noValidate = true;

    const editRow = document.createElement('div');
    editRow.className = 'task-edit-row';

    const editInput = document.createElement('input');
    editInput.type = 'text';
    editInput.className = `edit-input${state.editError ? ' has-error' : ''}`;
    editInput.value = task.title;
    editInput.maxLength = 180;
    editInput.setAttribute('aria-label', `Edit task: ${task.title}`);

    const saveBtn = document.createElement('button');
    saveBtn.type = 'submit';
    saveBtn.className = 'row-action-btn is-save';
    saveBtn.textContent = 'Save';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'row-action-btn';
    cancelBtn.textContent = 'Cancel';

    cancelBtn.addEventListener('click', () => {
      cancelEdit();
    });

    editInput.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        cancelEdit();
      }
    });

    editInput.addEventListener('input', () => {
      if (state.editError) {
        state.editError = '';
        editInput.classList.remove('has-error');
        const errEl = editForm.querySelector('.edit-error');
        if (errEl) errEl.remove();
      }
    });

    editForm.addEventListener('submit', (event) => {
      event.preventDefault();
      saveEdit(task.id, editInput.value);
    });

    editRow.appendChild(editInput);
    editRow.appendChild(saveBtn);
    editRow.appendChild(cancelBtn);
    editForm.appendChild(editRow);

    if (state.editError) {
      const errorText = document.createElement('p');
      errorText.className = 'edit-error';
      errorText.setAttribute('role', 'alert');
      errorText.textContent = state.editError;
      editForm.appendChild(errorText);
    }

    li.appendChild(editForm);
    return li;
  }

  const main = document.createElement('div');
  main.className = 'task-main';

  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'task-toggle';
  toggleBtn.setAttribute('role', 'checkbox');
  toggleBtn.setAttribute('aria-checked', String(task.completed));
  toggleBtn.setAttribute(
    'aria-label',
    task.completed
      ? `Mark "${task.title}" as incomplete`
      : `Mark "${task.title}" as completed`
  );

  const checkboxBox = document.createElement('span');
  checkboxBox.className = 'checkbox-box';
  const checkIcon = createSvgIcon('M3.5 8.5L6.5 11.5L12.5 5', '0 0 16 16', 13, 13);
  checkIcon.classList.add('checkbox-icon');
  checkboxBox.appendChild(checkIcon);
  toggleBtn.appendChild(checkboxBox);

  toggleBtn.addEventListener('click', () => {
    toggleTask(task.id);
  });

  const content = document.createElement('div');
  content.className = 'task-content';

  const titleEl = document.createElement('p');
  titleEl.className = 'task-title';
  titleEl.textContent = task.title;

  const metaEl = document.createElement('div');
  metaEl.className = 'task-meta';

  const statusSpan = document.createElement('span');
  statusSpan.className = 'task-status-text';
  statusSpan.textContent = task.completed ? 'Completed' : 'Active';

  const dotSep = document.createElement('span');
  dotSep.setAttribute('aria-hidden', 'true');
  dotSep.textContent = '·';

  const timeSpan = document.createElement('span');
  timeSpan.textContent = `Added ${formatTimestamp(task.createdAt)}`;

  metaEl.appendChild(statusSpan);
  metaEl.appendChild(dotSep);
  metaEl.appendChild(timeSpan);

  content.appendChild(titleEl);
  content.appendChild(metaEl);

  main.appendChild(toggleBtn);
  main.appendChild(content);

  const actions = document.createElement('div');
  actions.className = 'task-actions';

  const editBtn = document.createElement('button');
  editBtn.type = 'button';
  editBtn.className = 'row-action-btn';
  editBtn.setAttribute('aria-label', `Edit task "${task.title}"`);
  editBtn.appendChild(
    createSvgIcon(
      'M11.333 2.667a1.886 1.886 0 112.667 2.666L5.333 14 2 14.667 2.667 11.333l8.666-8.666z',
      '0 0 16 16',
      14,
      14
    )
  );
  const editLabel = document.createElement('span');
  editLabel.textContent = 'Edit';
  editBtn.appendChild(editLabel);
  editBtn.addEventListener('click', () => {
    startEdit(task.id);
  });

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.className = 'row-action-btn is-delete';
  deleteBtn.setAttribute('aria-label', `Delete task "${task.title}"`);
  deleteBtn.appendChild(
    createSvgIcon(
      'M2.5 4.5H13.5M6 4.5V3a1 1 0 011-1h2a1 1 0 011 1v1.5M12 4.5V13a1.5 1.5 0 01-1.5 1.5h-5A1.5 1.5 0 014 13V4.5',
      '0 0 16 16',
      14,
      14
    )
  );
  const deleteLabel = document.createElement('span');
  deleteLabel.textContent = 'Delete';
  deleteBtn.appendChild(deleteLabel);
  deleteBtn.addEventListener('click', () => {
    deleteTask(task.id);
  });

  actions.appendChild(editBtn);
  actions.appendChild(deleteBtn);

  li.appendChild(main);
  li.appendChild(actions);

  return li;
}

function render(focusEditInput = false) {
  const filteredTasks = getFilteredTasks();

  updateSummaryAndControls(filteredTasks.length);
  updateEmptyState(filteredTasks.length);

  const fragment = document.createDocumentFragment();
  filteredTasks.forEach((task) => {
    fragment.appendChild(createTaskRow(task));
  });

  elements.taskList.replaceChildren(fragment);

  if (focusEditInput && state.editingId) {
    const activeEditInput = elements.taskList.querySelector('.edit-input');
    if (activeEditInput) {
      activeEditInput.focus();
      const len = activeEditInput.value.length;
      activeEditInput.setSelectionRange(len, len);
    }
  }
}

function addTask(rawTitle) {
  const title = rawTitle.trim();
  if (!title) {
    setFormError('Please enter a task description before adding.');
    elements.taskInput.focus();
    return;
  }

  setFormError('');
  const now = Date.now();
  const newTask = {
    id: generateId(),
    title,
    completed: false,
    createdAt: now,
    updatedAt: now,
  };

  state.tasks.unshift(newTask);
  state.editingId = null;
  state.editError = '';
  saveTasks();

  elements.taskInput.value = '';
  render();
  announce(`Added task "${title}"`);
  elements.taskInput.focus();
}

function toggleTask(id) {
  const target = state.tasks.find((task) => task.id === id);
  if (!target) return;

  target.completed = !target.completed;
  target.updatedAt = Date.now();
  saveTasks();
  render();
  announce(
    `Marked "${target.title}" as ${target.completed ? 'completed' : 'active'}`
  );
}

function startEdit(id) {
  state.editingId = id;
  state.editError = '';
  render(true);
}

function saveEdit(id, rawTitle) {
  const trimmed = rawTitle.trim();
  if (!trimmed) {
    state.editError = 'Task title cannot be empty.';
    render(true);
    return;
  }

  const target = state.tasks.find((task) => task.id === id);
  if (!target) {
    state.editingId = null;
    state.editError = '';
    render();
    return;
  }

  target.title = trimmed;
  target.updatedAt = Date.now();
  state.editingId = null;
  state.editError = '';
  saveTasks();
  render();
  announce(`Updated task to "${trimmed}"`);
}

function cancelEdit() {
  state.editingId = null;
  state.editError = '';
  render();
}

function deleteTask(id) {
  const index = state.tasks.findIndex((task) => task.id === id);
  if (index === -1) return;

  const [removed] = state.tasks.splice(index, 1);
  if (state.editingId === id) {
    state.editingId = null;
    state.editError = '';
  }
  saveTasks();
  render();
  announce(`Deleted task "${removed.title}"`);
}

function clearCompleted() {
  const completedCount = state.tasks.filter((t) => t.completed).length;
  if (completedCount === 0) return;

  state.tasks = state.tasks.filter((task) => !task.completed);
  if (
    state.editingId &&
    !state.tasks.some((task) => task.id === state.editingId)
  ) {
    state.editingId = null;
    state.editError = '';
  }
  saveTasks();
  render();
  announce(`Cleared ${completedCount} completed tasks`);
}

function setFilter(nextFilter) {
  if (!VALID_FILTERS.has(nextFilter) || state.filter === nextFilter) return;
  state.filter = nextFilter;
  state.editingId = null;
  state.editError = '';
  saveFilter(nextFilter);
  render();
}

function bindEvents() {
  elements.taskForm.addEventListener('submit', (event) => {
    event.preventDefault();
    addTask(elements.taskInput.value);
  });

  elements.taskInput.addEventListener('input', () => {
    if (elements.formFeedback.textContent) {
      setFormError('');
    }
  });

  elements.filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      setFilter(btn.dataset.filter);
    });
  });

  elements.navFilterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      setFilter(btn.dataset.navFilter);
    });
  });

  elements.clearCompletedBtn.addEventListener('click', clearCompleted);
}

function init() {
  formatDateHeading();
  state.tasks = loadTasks();
  state.filter = loadFilter();
  bindEvents();
  render();
}

init();
