import { getChat, listChats } from '../services/chat.service.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const listChatsController = asyncHandler(async (req, res) => {
  const data = await listChats(req.user.uid, req.query.page, req.query.limit)
  res.json({
    success: true,
    data,
  })
})

export const getChatController = asyncHandler(async (req, res) => {
  const data = await getChat(req.user.uid, req.params.conversationId)
  res.json({
    success: true,
    data,
  })
})
