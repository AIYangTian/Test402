const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

const dataDir = path.join(__dirname, '..', 'data');
const dataFile = path.join(dataDir, 'todos.json');
const backupFile = path.join(dataDir, 'todos.backup.json');
const tempFile = path.join(dataDir, 'todos.tmp.json');

let writeChain = Promise.resolve();

function sanitizeTodo(rawTodo) {
  return {
    id: String(rawTodo.id),
    title: String(rawTodo.title || '').trim(),
    completed: Boolean(rawTodo.completed),
    createdAt: rawTodo.createdAt || new Date().toISOString(),
    updatedAt: rawTodo.updatedAt || rawTodo.createdAt || new Date().toISOString()
  };
}

function isValidTodo(rawTodo) {
  return rawTodo && typeof rawTodo.id === 'string' && typeof rawTodo.title === 'string';
}

async function ensureStore() {
  await fs.mkdir(dataDir, { recursive: true });

  try {
    await fs.access(dataFile);
  } catch {
    await fs.writeFile(dataFile, '[]', 'utf8');
  }
}

async function readTodoFile(filePath) {
  const raw = await fs.readFile(filePath, 'utf8');
  const parsed = JSON.parse(raw);

  if (!Array.isArray(parsed)) {
    throw new Error('Todo store must be a JSON array.');
  }

  return parsed.filter(isValidTodo).map(sanitizeTodo);
}

async function loadTodos() {
  await ensureStore();

  try {
    return await readTodoFile(dataFile);
  } catch (error) {
    try {
      const recovered = await readTodoFile(backupFile);
      await persistTodos(recovered);
      return recovered;
    } catch {
      throw new Error(`Todo data could not be read safely: ${error.message}`);
    }
  }
}

async function persistTodos(todos) {
  const payload = JSON.stringify(todos, null, 2);

  try {
    await fs.copyFile(dataFile, backupFile);
  } catch {
    // No backup exists on the first save.
  }

  await fs.writeFile(tempFile, payload, 'utf8');
  await fs.rename(tempFile, dataFile);
}

function queueWrite(work) {
  const result = writeChain.then(work, work);
  writeChain = result.catch(() => {});
  return result;
}

async function createTodo(title) {
  return queueWrite(async () => {
    const todos = await loadTodos();
    const now = new Date().toISOString();
    const todo = {
      id: crypto.randomUUID(),
      title,
      completed: false,
      createdAt: now,
      updatedAt: now
    };

    todos.push(todo);
    await persistTodos(todos);
    return todo;
  });
}

async function updateTodo(id, updates) {
  return queueWrite(async () => {
    const todos = await loadTodos();
    const todo = todos.find((item) => item.id === id);

    if (!todo) {
      return null;
    }

    if (typeof updates.title === 'string' && updates.title.trim()) {
      todo.title = updates.title.trim();
    }

    if (typeof updates.completed === 'boolean') {
      todo.completed = updates.completed;
    }

    todo.updatedAt = new Date().toISOString();
    await persistTodos(todos);
    return todo;
  });
}

async function deleteTodo(id) {
  return queueWrite(async () => {
    const todos = await loadTodos();
    const index = todos.findIndex((item) => item.id === id);

    if (index === -1) {
      return null;
    }

    const [removedTodo] = todos.splice(index, 1);
    await persistTodos(todos);
    return removedTodo;
  });
}

async function clearCompletedTodos() {
  return queueWrite(async () => {
    const todos = await loadTodos();
    const remaining = todos.filter((item) => !item.completed);
    const removedCount = todos.length - remaining.length;

    if (removedCount > 0) {
      await persistTodos(remaining);
    }

    return {
      removedCount,
      remaining
    };
  });
}

module.exports = {
  loadTodos,
  createTodo,
  updateTodo,
  deleteTodo,
  clearCompletedTodos
};
