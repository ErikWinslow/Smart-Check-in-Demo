function handleDatabaseError(res, error) {
  // Routes can set statusCode for validation errors they detect themselves.
  if (error.statusCode) {
    return res.status(error.statusCode).json({
      message: error.message,
    });
  }

  // PostgreSQL unique constraint violation.
  if (error.code === "23505") {
    return res.status(409).json({
      message: "A record with this value already exists.",
    });
  }

  // PostgreSQL foreign key violation.
  if (error.code === "23503") {
    return res.status(409).json({
      message: "This record is connected to another record and cannot be deleted.",
    });
  }

  // Invalid values: CHECK, NOT NULL, invalid type or value too long.
  if (["23514", "23502", "22001", "22P02"].includes(error.code)) {
    return res.status(400).json({
      message: "One or more values are not allowed.",
    });
  }

  console.error("Database request failed:", error);
  return res.status(500).json({
    message: "A database error occurred.",
  });
}

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

module.exports = {
  handleDatabaseError,
  createHttpError,
};
