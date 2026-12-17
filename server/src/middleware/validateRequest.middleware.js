const requestParts = ['body', 'query', 'params']

export function validateRequest(schemas) {
  return (req, res, next) => {
    const validated = {}
    const errors = []

    for (const part of requestParts) {
      const schema = schemas[part]
      if (!schema) continue

      const result = schema.safeParse(req[part])
      if (result.success) {
        validated[part] = result.data
        continue
      }

      for (const issue of result.error.issues) {
        errors.push({
          field: [part, ...issue.path].join('.'),
          message: issue.message,
        })
      }
    }

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Request validation failed',
        errors,
      })
    }

    for (const [part, value] of Object.entries(validated)) {
      Object.defineProperty(req, part, {
        configurable: true,
        enumerable: true,
        writable: true,
        value,
      })
    }

    return next()
  }
}
