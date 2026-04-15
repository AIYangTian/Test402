function badRequest(message, details) {
  return {
    status: 400,
    error: {
      code: 'BAD_REQUEST',
      message,
      details
    }
  };
}

function validateTodoId(id) {
  if (!id || typeof id !== 'string') {
    return badRequest('Todo id is required.', { field: 'id' });
  }

  return null;
}

function validateCreatePayload(body) {
  if (!body || typeof body !== 'object') {
    return badRequest('Request body must be a JSON object.');
  }

  if (typeof body.title !== 'string' || !body.title.trim()) {
    return badRequest('Title is required.', { field: 'title' });
  }

  if (body.title.trim().length > 120) {
    return badRequest('Title must be 120 characters or fewer.', { field: 'title' });
  }

  return null;
}

function validateUpdatePayload(body) {
  if (!body || typeof body !== 'object') {
    return badRequest('Request body must be a JSON object.');
  }

  const hasTitle = Object.prototype.hasOwnProperty.call(body, 'title');
  const hasCompleted = Object.prototype.hasOwnProperty.call(body, 'completed');

  if (!hasTitle && !hasCompleted) {
    return badRequest('At least one updatable field is required.', {
      allowedFields: ['title', 'completed']
    });
  }

  if (hasTitle) {
    if (typeof body.title !== 'string' || !body.title.trim()) {
      return badRequest('Title must be a non-empty string.', { field: 'title' });
    }

    if (body.title.trim().length > 120) {
      return badRequest('Title must be 120 characters or fewer.', { field: 'title' });
    }
  }

  if (hasCompleted && typeof body.completed !== 'boolean') {
    return badRequest('Completed must be a boolean value.', { field: 'completed' });
  }

  return null;
}

module.exports = {
  validateTodoId,
  validateCreatePayload,
  validateUpdatePayload
};
