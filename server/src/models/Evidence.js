import mongoose from 'mongoose';

const evidenceSchema = new mongoose.Schema(
  {
    alert: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Alert',
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      enum: ['photo', 'video', 'audio'],
      required: true,
    },
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
    mimeType: { type: String, default: '' },
    sizeBytes: { type: Number, default: 0 },
    chunkIndex: { type: Number, default: 0 },
    timestamp: { type: Date, default: Date.now, immutable: true },
  },
  { timestamps: true }
);

// Evidence cannot be edited once created
evidenceSchema.pre(['findOneAndUpdate', 'updateOne', 'updateMany'], function preventEdit(next) {
  next(new Error('Evidence records are immutable and cannot be modified'));
});

export const Evidence = mongoose.model('Evidence', evidenceSchema);
