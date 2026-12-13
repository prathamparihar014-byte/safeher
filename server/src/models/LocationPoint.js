import mongoose from 'mongoose';

const locationPointSchema = new mongoose.Schema(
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
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    accuracy: { type: Number },
    speed: { type: Number },
    batteryLevel: { type: Number },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

export const LocationPoint = mongoose.model('LocationPoint', locationPointSchema);
