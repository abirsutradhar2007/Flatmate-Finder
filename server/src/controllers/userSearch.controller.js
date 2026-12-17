import { searchUsers } from '../services/userSearch.service.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const searchUsersController = asyncHandler(async (req, res) => {
  const data = await searchUsers(req.user.uid, req.query)
  res.json({
    success: true,
    data,
  })
})
