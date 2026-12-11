const STATUS = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INSUFFICIENT_STOCK: 409,
  CONFLICT: 409,
  AI_QUOTA_EXCEEDED: 503,
  AI_TIMEOUT: 504,
  DS_UNAVAILABLE: 503,
  INTERNAL_ERROR: 500,
};

class AppError extends Error {
  constructor(code, message, details) {
    super(message);
    this.code = code;
    this.status = STATUS[code] || 500;
    this.details = details;
  }
}

module.exports = { AppError, STATUS };
