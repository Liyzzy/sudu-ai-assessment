// Handles requests to URLs that do not exist on this API.
function notFoundHandler(req, res) {
  res.status(404).json({
    error: 'Route not found.',
    path: req.originalUrl,
  });
}

// Always has 4 parameters (err, req, res, next) so Express recognizes it.
function errorHandler(err, req, res, next) {
  // Handle malformed JSON sent in a POST or PATCH request body
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Invalid JSON format in request body.',
    });
  }

  // Only print full error logs outside automated test runs
  if (process.env.NODE_ENV !== 'test') {
    console.error('Unhandled API Error:', err);
  }

  return res.status(500).json({
    error: 'Internal server error. Please try again later.',
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};