const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse({
    body: req.body,
    query: req.query,
    params: req.params,
  });

  if (!result.success) {
    const errors = result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    return res.status(400).json({
      message: 'Validation failed',
      errors,
    });
  }

  if (result.data.body !== undefined) {
    req.body = result.data.body;
  }
  if (result.data.query !== undefined) {
    req.query = result.data.query;
  }
  if (result.data.params !== undefined) {
    req.params = result.data.params;
  }

  return next();
};

module.exports = validate;
