import app from './app.js'
import { connectDatabase } from './config/database.js'
import { config } from './config/env.js'
import dns from 'dns'

dns.setServers(["8.8.8.8", "1.1.1.1"]);
try {
  await connectDatabase()
  app.listen(config.PORT, () => {
    console.info(`API listening on port ${config.PORT}`)
  })
} catch (error) {
  console.error('Server startup failed; MongoDB is unavailable.')
  process.exitCode = 1
}
