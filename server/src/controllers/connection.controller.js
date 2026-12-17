import {
  acceptConnectionRequest,
  cancelConnectionRequest,
  getIncomingRequests,
  getOutgoingRequests,
  rejectConnectionRequest,
  sendConnectionRequest,
} from '../services/connection.service.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const sendConnectionRequestController = asyncHandler(async (req, res) => {
  const connection = await sendConnectionRequest(req.user.uid, req.body.receiverUid)
  res.status(201).json({
    success: true,
    message: 'Connection request sent',
    data: {
      connectionId: connection._id.toString(),
      status: connection.status,
      createdAt: connection.createdAt,
    },
  })
})

export const getIncomingRequestsController = asyncHandler(async (req, res) => {
  const data = await getIncomingRequests(req.user.uid, req.query.page, req.query.limit)
  res.json({
    success: true,
    data,
  })
})

export const getOutgoingRequestsController = asyncHandler(async (req, res) => {
  const data = await getOutgoingRequests(req.user.uid, req.query.page, req.query.limit)
  res.json({
    success: true,
    data,
  })
})

export const cancelConnectionRequestController = asyncHandler(async (req, res) => {
  const data = await cancelConnectionRequest(req.user.uid, req.params.connectionId)
  res.json({
    success: true,
    message: 'Connection request cancelled',
    data,
  })
})

export const acceptConnectionRequestController = asyncHandler(async (req, res) => {
  const data = await acceptConnectionRequest(req.user.uid, req.params.connectionId)
  res.json({
    success: true,
    message: 'Connection accepted and conversation initialized',
    data,
  })
})

export const rejectConnectionRequestController = asyncHandler(async (req, res) => {
  const data = await rejectConnectionRequest(req.user.uid, req.params.connectionId)
  res.json({
    success: true,
    message: 'Connection request rejected',
    data,
  })
})
