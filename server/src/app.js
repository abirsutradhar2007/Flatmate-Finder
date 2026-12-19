import cors from 'cors'
import express from 'express'
import { config } from './config/env.js'
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js'
import chatRouter from './routes/chat.routes.js'
import connectionRouter from './routes/connection.routes.js'
import discoveryRouter from './routes/discovery.routes.js'
import healthRouter from './routes/health.routes.js'
import notificationRouter from './routes/notification.routes.js'
import profileRouter from './routes/profile.routes.js'
import userSearchRouter from './routes/userSearch.routes.js'

const app = express()

app.use(cors({
  origin: config.CLIENT_URL,
  credentials: true,
}))
app.use(express.json({ limit: '512kb' }))
app.use('/api', healthRouter)
app.use('/api/chats', chatRouter)
app.use('/api/discover', discoveryRouter)
app.use('/api/connections', connectionRouter)
app.use('/api/notifications', notificationRouter)
app.use('/api/profiles', profileRouter)
app.use('/api/search', userSearchRouter)
app.use(notFoundHandler)
app.use(errorHandler)

export default app
