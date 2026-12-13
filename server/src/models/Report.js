import mongoose from 'mongoose';

const reportSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    category: {
      type: String,
      enum: ['poor_lighting', 'harassment', 'stalking', 'isolated_area', 'unsafe_transport', 'other'],
      required: true,
    },
    description: { type: String, required: true, trim: true, maxlength: 1000 },
    location: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
      address: { type: String, trim: true, default: '' },
    },
    severity: { type: Number, min: 1, max: 5, default: 3 },
    photoUrl: { type: String, default: '' },
    anonymous: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
      index: true,
    },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const Report = mongoose.model('Report', reportSchema);
