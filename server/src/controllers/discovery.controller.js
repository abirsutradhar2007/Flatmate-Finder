import { discoverUsers } from '../services/discovery.service.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const discoverUsersController = asyncHandler(async (req, res) => {
  const result = await discoverUsers(req.user.uid, req.query)
  res.json({
    success: true,
    data: result,
  })
})
