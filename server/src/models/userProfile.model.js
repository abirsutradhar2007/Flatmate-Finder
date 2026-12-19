import mongoose from 'mongoose'

const userProfileSchema = new mongoose.Schema({
  firebaseUid: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 50,
  },
  age: {
    type: Number,
    required: true,
    min: 18,
  },
  occupation: {
    type: String,
    required: true,
    trim: true,
    maxlength: 60,
  },
  city: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
  },
  preferredLocations: {
    type: [{
      type: String,
      trim: true,
      lowercase: true,
    }],
    required: true,
    validate: {
      validator: (locations) => locations.length > 0,
      message: 'At least one preferred location is required',
    },
  },
  budgetMin: {
    type: Number,
    required: true,
    min: 1,
  },
  budgetMax: {
    type: Number,
    required: true,
    min: 1,
    validate: {
      validator(value) {
        return value >= this.budgetMin
      },
      message: 'Maximum budget must be greater than or equal to minimum budget',
    },
  },
  foodPreference: {
    type: String,
    enum: ['vegetarian', 'non_vegetarian', 'vegan', 'no_preference'],
    required: true,
  },
  smoking: {
    type: String,
    enum: ['yes', 'no', 'comfortable_with_smokers'],
    required: true,
  },
  cleanliness: {
    type: String,
    enum: ['very_clean', 'moderate', 'relaxed'],
    required: true,
  },
  moveInDate: {
    type: Date,
    required: true,
  },
  photoUrl: {
    type: String,
    default: null,
    maxlength: 350000,
  },
  availabilityStatus: {
    type: String,
    enum: ['active', 'paused', 'found'],
    default: 'active',
    index: true,
  },
}, {
  timestamps: true,
})

userProfileSchema.index({
  availabilityStatus: 1,
  city: 1,
})

const UserProfile = mongoose.models.UserProfile
  ?? mongoose.model('UserProfile', userProfileSchema)

export default UserProfile
