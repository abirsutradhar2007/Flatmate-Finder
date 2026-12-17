import mongoose from 'mongoose'
import { config } from './env.js'

let connectionPromise

export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection
  }

  if (connectionPromise) {
    return connectionPromise
  }

  connectionPromise = mongoose.connect(config.MONGODB_URI)
    .then((connection) => {
      console.info('Connected to MongoDB')
      return connection.connection
    })
    .catch((error) => {
      console.error('MongoDB connection failed')
      throw error
    })
    .finally(() => {
      connectionPromise = undefined
    })

  return connectionPromise
}
