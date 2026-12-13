import mongoose from 'mongoose';

const journeySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    destination: { type: String, required: true, trim: true, maxlength: 200 },
    durationMinutes: { type: Number, required: true, min: 1, max: 720 },
    startedAt: { type: Date, default: Date.now },
    expectedArrivalAt: { type: Date, required: true, index: true },
    checkedInAt: { type: Date },
    status: {
      type: String,
      enum: ['active', 'checked_in', 'sos_triggered', 'cancelled'],
      default: 'active',
      index: true,
    },
    alert: { type: mongoose.Schema.Types.ObjectId, ref: 'Alert' },
  },
  { timestamps: true }
);

export const Journey = mongoose.model('Journey', journeySchema);
