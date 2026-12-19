import mongoose from 'mongoose'

const notificationSchema = new mongoose.Schema({
  recipientUid: {
    type: String,
    required: true,
    index: true,
  },
  actorUid: {
    type: String,
    default: null,
  },
  actorName: {
    type: String,
    trim: true,
    maxlength: 80,
    default: 'Someone',
  },
  type: {
    type: String,
    enum: ['connection_request', 'connection_accepted', 'chat_message'],
    required: true,
  },
  message: {
    type: String,
    required: true,
    trim: true,
    maxlength: 280,
  },
  link: {
    type: String,
    trim: true,
    maxlength: 200,
    default: '/requests',
  },
  read: {
    type: Boolean,
    default: false,
    index: true,
  },
}, {
  timestamps: true,
})

notificationSchema.index({ recipientUid: 1, createdAt: -1 })
notificationSchema.index({ recipientUid: 1, read: 1 })

const Notification = mongoose.models.Notification
  ?? mongoose.model('Notification', notificationSchema)

export default Notification
