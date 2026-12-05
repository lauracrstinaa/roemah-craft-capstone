const { AppError } = require('../utils/errors');

// source: 'body' | 'query' | 'params'
const validate = (schema, source = 'body') => (req, res, next) => {
  const { value, error } = schema.validate(req[source], {
    abortEarly: false,
    stripUnknown: true,
    convert: true,
  });
  if (error) {
    const details = error.details.map((d) => ({ field: d.path.join('.'), message: d.message }));
    return next(new AppError('VALIDATION_ERROR', details[0].message, details));
  }
  req[source] = value;
  next();
};

module.exports = validate;
