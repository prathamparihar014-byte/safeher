import mongoose from 'mongoose';

const timelineItemSchema = new mongoose.Schema(
  {
    event: { type: String, required: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    actorName: { type: String, default: '' },
    details: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const watcherSchema = new mongoose.Schema(
  {
    viewerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    viewerName: { type: String, default: 'Public Tracking Link' },
    via: { type: String, enum: ['dashboard', 'tracking_link', 'admin'], default: 'dashboard' },
    watchedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const alertSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['active', 'resolved', 'cancelled'],
      default: 'active',
      index: true,
    },
    triggerType: {
      type: String,
      enum: ['button', 'shake', 'voice', 'noise', 'journey', 'manual_share', 'silent'],
      default: 'button',
      index: true,
    },
    silent: { type: Boolean, default: false },
    startTime: { type: Date, default: Date.now, index: true },
    endTime: { type: Date },
    durationSeconds: { type: Number, default: 0 },
    trackingTokenHash: { type: String, select: false, index: true },
    trackingTokenExpiresAt: { type: Date },
    batteryLevel: { type: Number, min: 0, max: 100 },
    lastLocation: {
      lat: { type: Number },
      lng: { type: Number },
      accuracy: { type: Number },
      address: { type: String, default: '' },
      updatedAt: { type: Date },
    },
    notifiedContacts: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        name: String,
        channels: [String],
        respondedAt: Date,
      },
    ],
    watchedBy: { type: [watcherSchema], default: [] },
    timeline: { type: [timelineItemSchema], default: [] },
  },
  { timestamps: true }
);

export const Alert = mongoose.model('Alert', alertSchema);
