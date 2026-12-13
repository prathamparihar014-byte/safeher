import mongoose from 'mongoose';

const trustedLinkSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    trusted: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'paused', 'rejected', 'revoked'],
      default: 'pending',
      index: true,
    },
    initiatedBy: {
      type: String,
      enum: ['user', 'trusted'],
      required: true,
    },
    nickname: {
      type: String,
      trim: true,
      maxlength: 60,
      default: '',
    },
    permissions: {
      viewLocation: { type: Boolean, default: true },
      receiveAlerts: { type: Boolean, default: true },
      viewMedicalOnSos: { type: Boolean, default: true },
    },
    approvedAt: { type: Date },
  },
  { timestamps: true }
);

trustedLinkSchema.index({ user: 1, trusted: 1 }, { unique: true });

export const TrustedLink = mongoose.model('TrustedLink', trustedLinkSchema);
