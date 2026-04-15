const todoForm = document.querySelector('#todo-form');
const todoInput = document.querySelector('#todo-input');
const todoList = document.querySelector('#todo-list');
const todoCount = document.querySelector('#todo-count');
const pythonTime = document.querySelector('#python-time');
const pythonFocus = document.querySelector('#python-focus');
const pythonHealth = document.querySelector('#python-health');
const todoTemplate = document.querySelector('#todo-item-template');
const searchInput = document.querySelector('#search-input');
const filters = document.querySelector('#filters');
const clearCompletedButton = document.querySelector('#clear-completed-button');
const messageBar = document.querySelector('#message-bar');

const todoApiBase = '/api/todos';
const pythonBaseUrl = `${window.location.protocol}//${window.location.hostname}:5050`;

const state = {
  todos: [],
  filter: 'all',
  search: ''
};

async function request(url, options = {}) {
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMessage = payload?.error?.message || payload?.message || 'Request failed';
    throw new Error(errorMessage);
  }

  return payload;
}

function showMessage(text, type = 'info') {
  messageBar.textContent = text;
  messageBar.dataset.type = type;
  messageBar.classList.toggle('visible', Boolean(text));
}

function getVisibleTodos() {
  const keyword = state.search.trim().toLowerCase();

  return state.todos.filter((todo) => {
    const matchesFilter =
      state.filter === 'all' ||
      (state.filter === 'active' && !todo.completed) ||
      (state.filter === 'completed' && todo.completed);

    const matchesSearch = !keyword || todo.title.toLowerCase().includes(keyword);
    return matchesFilter && matchesSearch;
  });
}

function updateSummary(visibleTodos) {
  const total = state.todos.length;
  const completedCount = state.todos.filter((todo) => todo.completed).length;
  const pendingCount = total - completedCount;

  todoCount.textContent = `共 ${total} 条任务，未完成 ${pendingCount} 条，已完成 ${completedCount} 条`;
  clearCompletedButton.disabled = completedCount === 0;

  if (!visibleTodos.length && total > 0) {
    showMessage('当前筛选条件下没有匹配的任务。', 'info');
  } else if (messageBar.dataset.type === 'info') {
    showMessage('', 'info');
  }
}

function startEdit(item, todo, titleElement, inputElement) {
  item.classList.add('editing');
  inputElement.value = todo.title;
  inputElement.hidden = false;
  titleElement.hidden = true;
  inputElement.focus();
  inputElement.select();
}

function stopEdit(item, titleElement, inputElement) {
  item.classList.remove('editing');
  titleElement.hidden = false;
  inputElement.hidden = true;
}

async function saveEdit(item, todo, titleElement, inputElement) {
  const nextTitle = inputElement.value.trim();

  if (!nextTitle) {
    showMessage('任务标题不能为空。', 'error');
    inputElement.focus();
    return;
  }

  if (nextTitle === todo.title) {
    stopEdit(item, titleElement, inputElement);
    return;
  }

  try {
    await request(`${todoApiBase}/${todo.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: nextTitle })
    });
    showMessage('任务已更新。', 'success');
    stopEdit(item, titleElement, inputElement);
    await loadTodos();
  } catch (error) {
    showMessage(`更新失败：${error.message}`, 'error');
  }
}

function renderTodos() {
  const visibleTodos = getVisibleTodos();
  todoList.innerHTML = '';

  if (!visibleTodos.length) {
    const emptyState = document.createElement('li');
    emptyState.className = 'empty';
    emptyState.innerHTML =
      state.todos.length === 0
        ? '<strong>今天还没有安排。</strong><span>先添加一条任务，开始你的本地清单。</span>'
        : '<strong>没有匹配结果。</strong><span>试试调整搜索词或切换筛选条件。</span>';
    todoList.appendChild(emptyState);
  } else {
    visibleTodos.forEach((todo) => {
      const item = todoTemplate.content.firstElementChild.cloneNode(true);
      const checkbox = item.querySelector('input[type="checkbox"]');
      const title = item.querySelector('.todo-title');
      const editInput = item.querySelector('.todo-edit-input');
      const editButton = item.querySelector('.edit-button');
      const deleteButton = item.querySelector('.delete-button');

      checkbox.checked = todo.completed;
      title.textContent = todo.title;
      editInput.hidden = true;
      item.classList.toggle('done', todo.completed);

      checkbox.addEventListener('change', async () => {
        try {
          await request(`${todoApiBase}/${todo.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ completed: checkbox.checked })
          });
          await loadTodos();
        } catch (error) {
          showMessage(`状态更新失败：${error.message}`, 'error');
        }
      });

      title.addEventListener('dblclick', () => {
        startEdit(item, todo, title, editInput);
      });

      editButton.addEventListener('click', async () => {
        if (item.classList.contains('editing')) {
          await saveEdit(item, todo, title, editInput);
          return;
        }

        startEdit(item, todo, title, editInput);
      });

      editInput.addEventListener('keydown', async (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          await saveEdit(item, todo, title, editInput);
        }

        if (event.key === 'Escape') {
          stopEdit(item, title, editInput);
        }
      });

      editInput.addEventListener('blur', async () => {
        if (item.classList.contains('editing')) {
          await saveEdit(item, todo, title, editInput);
        }
      });

      deleteButton.addEventListener('click', async () => {
        try {
          await request(`${todoApiBase}/${todo.id}`, {
            method: 'DELETE'
          });
          showMessage('任务已删除。', 'success');
          await loadTodos();
        } catch (error) {
          showMessage(`删除失败：${error.message}`, 'error');
        }
      });

      todoList.appendChild(item);
    });
  }

  updateSummary(visibleTodos);
}

async function loadPythonWidgets() {
  const completedCount = state.todos.filter((todo) => todo.completed).length;
  const pendingCount = state.todos.length - completedCount;

  try {
    const [timeData, healthData, focusData] = await Promise.all([
      request(`${pythonBaseUrl}/time`, { method: 'GET' }),
      request(`${pythonBaseUrl}/health`, { method: 'GET' }),
      request(
        `${pythonBaseUrl}/focus?pending=${encodeURIComponent(pendingCount)}&completed=${encodeURIComponent(
          completedCount
        )}`,
        { method: 'GET' }
      )
    ]);

    pythonTime.textContent = `当前时间：${timeData.display} (${timeData.timezone})`;
    pythonHealth.textContent = `服务状态：${healthData.status}`;
    pythonFocus.textContent = `今日建议：${focusData.suggestion}`;
  } catch (error) {
    pythonTime.textContent = '当前时间：Python 服务不可用';
    pythonHealth.textContent = `服务状态：${error.message}`;
    pythonFocus.textContent = '今日建议：等待 Python 服务恢复后显示';
  }
}

async function loadTodos() {
  try {
    const data = await request(todoApiBase, { method: 'GET' });
    state.todos = data.items || [];
    renderTodos();
    await loadPythonWidgets();
  } catch (error) {
    todoCount.textContent = `任务加载失败：${error.message}`;
    showMessage(`任务加载失败：${error.message}`, 'error');
  }
}

todoForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const title = todoInput.value.trim();

  if (!title) {
    showMessage('请输入任务标题。', 'error');
    return;
  }

  try {
    await request(todoApiBase, {
      method: 'POST',
      body: JSON.stringify({ title })
    });
    todoInput.value = '';
    todoInput.focus();
    showMessage('任务添加成功。', 'success');
    await loadTodos();
  } catch (error) {
    showMessage(`添加失败：${error.message}`, 'error');
  }
});

searchInput.addEventListener('input', () => {
  state.search = searchInput.value;
  renderTodos();
});

filters.addEventListener('click', (event) => {
  const button = event.target.closest('[data-filter]');
  if (!button) {
    return;
  }

  state.filter = button.dataset.filter;
  Array.from(filters.querySelectorAll('[data-filter]')).forEach((item) => {
    item.classList.toggle('active', item === button);
  });
  renderTodos();
});

clearCompletedButton.addEventListener('click', async () => {
  try {
    const result = await request(`${todoApiBase}?completed=true`, {
      method: 'DELETE'
    });
    showMessage(`已清空 ${result.removedCount} 条已完成任务。`, 'success');
    await loadTodos();
  } catch (error) {
    showMessage(`清空失败：${error.message}`, 'error');
  }
});

loadTodos();
setInterval(loadPythonWidgets, 30000);
