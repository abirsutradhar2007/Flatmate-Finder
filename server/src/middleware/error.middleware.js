import { AppError } from '../utils/AppError.js'

export function notFoundHandler(req, res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`))
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error)
  }

  let statusCode = error.statusCode ?? error.status ?? 500
  let message = error.message ?? 'Internal server error'
  let errors

  if (error.name === 'ValidationError' && error.errors) {
    statusCode = 400
    message = 'Request validation failed'
    errors = Object.entries(error.errors).map(([field, issue]) => ({
      field,
      message: issue.message,
    }))
  } else if (error.code === 11000) {
    statusCode = 409
    message = 'A record with the provided value already exists'
    errors = Object.keys(error.keyPattern ?? {}).map((field) => ({
      field,
      message: 'Must be unique',
    }))
  } else if (error.name === 'CastError' && error.kind === 'ObjectId') {
    statusCode = 400
    message = 'Invalid MongoDB ObjectId'
  } else if (error.type === 'entity.parse.failed') {
    statusCode = 400
    message = 'Malformed JSON request body'
  } else if (!(error instanceof AppError)) {
    statusCode = 500
    message = 'Internal server error'
  }

  const response = {
    success: false,
    message,
  }

  if (errors) {
    response.errors = errors
  }

  if (process.env.NODE_ENV !== 'production' && error.stack) {
    response.stack = error.stack
  }

  if (statusCode >= 500) {
    console.error(error)
  }

  return res.status(statusCode).json(response)
}
