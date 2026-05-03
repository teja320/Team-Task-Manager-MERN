const notFound = (req, res, next) => {
  res.status(404);
  next(new Error(`Route not found: ${req.originalUrl}`));
};

const errorHandler = (err, req, res, next) => {
  const statusCode = res.statusCode && res.statusCode !== 200 ? res.statusCode : 500;

  if (err.code === 11000) {
    return res.status(409).json({ message: "Duplicate record found" });
  }

  res.status(statusCode).json({ message: err.message || "Server error" });
};

module.exports = { notFound, errorHandler };
