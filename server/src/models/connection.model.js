import mongoose from 'mongoose'

const connectionSchema = new mongoose.Schema({
  senderUid: {
    type: String,
    required: true,
    index: true,
  },
  receiverUid: {
    type: String,
    required: true,
    index: true,
  },
  pairKey: {
    type: String,
    required: true,
    unique: true,
  },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'rejected', 'cancelled'],
    default: 'pending',
    index: true,
  },
  conversationId: {
    type: String,
    default: null,
  },
}, {
  timestamps: true,
})

connectionSchema.index({ senderUid: 1, status: 1, createdAt: -1 })
connectionSchema.index({ receiverUid: 1, status: 1, createdAt: -1 })

const Connection = mongoose.models.Connection
  ?? mongoose.model('Connection', connectionSchema)

export default Connection
