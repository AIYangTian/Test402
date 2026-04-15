const express = require('express');
const path = require('path');
const { spawn } = require('child_process');
const { loadTodos, createTodo, updateTodo, deleteTodo, clearCompletedTodos } = require('./todoStore');
const { validateTodoId, validateCreatePayload, validateUpdatePayload } = require('./validators');

const app = express();
const nodePort = process.env.PORT || 3000;
const pythonPort = process.env.PYTHON_PORT || 5050;
const publicDir = path.join(__dirname, '..', 'public');

let pythonProcess = null;
let browserOpened = false;

app.use(express.json());
app.use(express.static(publicDir));

function sendError(res, status, code, message, details) {
  res.status(status).json({
    error: {
      code,
      message,
      details: details || null
    }
  });
}

app.get('/api/todos', async (_req, res) => {
  try {
    const todos = await loadTodos();
    res.json({
      items: todos,
      total: todos.length
    });
  } catch (error) {
    sendError(res, 500, 'TODO_LOAD_FAILED', 'Failed to load todos.', error.message);
  }
});

app.post('/api/todos', async (req, res) => {
  const validation = validateCreatePayload(req.body);
  if (validation) {
    return res.status(validation.status).json(validation);
  }

  try {
    const todo = await createTodo(req.body.title.trim());
    res.status(201).json(todo);
  } catch (error) {
    sendError(res, 500, 'TODO_CREATE_FAILED', 'Failed to create todo.', error.message);
  }
});

app.patch('/api/todos/:id', async (req, res) => {
  const idValidation = validateTodoId(req.params.id);
  if (idValidation) {
    return res.status(idValidation.status).json(idValidation);
  }

  const payloadValidation = validateUpdatePayload(req.body);
  if (payloadValidation) {
    return res.status(payloadValidation.status).json(payloadValidation);
  }

  try {
    const updatedTodo = await updateTodo(req.params.id, req.body);

    if (!updatedTodo) {
      return sendError(res, 404, 'TODO_NOT_FOUND', 'Todo not found.', { id: req.params.id });
    }

    res.json(updatedTodo);
  } catch (error) {
    sendError(res, 500, 'TODO_UPDATE_FAILED', 'Failed to update todo.', error.message);
  }
});

app.delete('/api/todos/:id', async (req, res) => {
  const validation = validateTodoId(req.params.id);
  if (validation) {
    return res.status(validation.status).json(validation);
  }

  try {
    const removedTodo = await deleteTodo(req.params.id);

    if (!removedTodo) {
      return sendError(res, 404, 'TODO_NOT_FOUND', 'Todo not found.', { id: req.params.id });
    }

    res.json(removedTodo);
  } catch (error) {
    sendError(res, 500, 'TODO_DELETE_FAILED', 'Failed to delete todo.', error.message);
  }
});

app.delete('/api/todos', async (req, res) => {
  if (req.query.completed !== 'true') {
    return sendError(
      res,
      400,
      'BAD_REQUEST',
      'Only completed todo cleanup is supported.',
      { expectedQuery: 'completed=true' }
    );
  }

  try {
    const result = await clearCompletedTodos();
    res.json(result);
  } catch (error) {
    sendError(res, 500, 'TODO_CLEAR_FAILED', 'Failed to clear completed todos.', error.message);
  }
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

function startPythonService() {
  const pythonScript = path.join(__dirname, '..', 'python', 'service.py');
  const attempts = [
    { command: 'py', args: ['-3', pythonScript, pythonPort] },
    { command: 'python', args: [pythonScript, pythonPort] }
  ];

  const tryLaunch = (index) => {
    if (index >= attempts.length) {
      console.warn('Python helper service was not started. Install Python or use the Windows py launcher.');
      return;
    }

    const attempt = attempts[index];
    const child = spawn(attempt.command, attempt.args, {
      stdio: 'inherit',
      windowsHide: false
    });

    let settled = false;

    child.once('spawn', () => {
      settled = true;
      pythonProcess = child;
      console.log(`Python helper service started on port ${pythonPort}.`);
    });

    child.once('error', () => {
      if (!settled) {
        tryLaunch(index + 1);
      }
    });

    child.once('exit', (code) => {
      if (!settled) {
        tryLaunch(index + 1);
        return;
      }

      if (code !== null) {
        console.log(`Python helper service stopped with code ${code}.`);
      }
    });
  };

  tryLaunch(0);
}

function openBrowser(url) {
  if (browserOpened) {
    return;
  }

  browserOpened = true;
  const command = process.platform === 'win32' ? 'cmd' : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url];

  const browserProcess = spawn(command, args, {
    detached: true,
    stdio: 'ignore'
  });

  browserProcess.unref();
}

function shutdown() {
  if (pythonProcess && !pythonProcess.killed) {
    pythonProcess.kill();
  }
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('exit', shutdown);

startPythonService();

app.listen(nodePort, () => {
  const url = `http://127.0.0.1:${nodePort}`;
  console.log(`Node server started on ${url}`);
  console.log(`Todo API: ${url}/api/todos`);
  console.log(`Python helper service: http://127.0.0.1:${pythonPort}`);
  openBrowser(url);
});
