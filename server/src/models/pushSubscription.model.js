import mongoose from 'mongoose'

const pushSubscriptionSchema = new mongoose.Schema({
  userUid: {
    type: String,
    required: true,
    index: true,
  },
  endpoint: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  keys: {
    p256dh: {
      type: String,
      required: true,
      trim: true,
    },
    auth: {
      type: String,
      required: true,
      trim: true,
    },
  },
  userAgent: {
    type: String,
    trim: true,
    maxlength: 300,
    default: '',
  },
}, {
  timestamps: true,
})

const PushSubscription = mongoose.models.PushSubscription
  ?? mongoose.model('PushSubscription', pushSubscriptionSchema)

export default PushSubscription
