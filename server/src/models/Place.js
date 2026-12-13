import mongoose from 'mongoose';

const placeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 150 },
    type: {
      type: String,
      enum: ['police', 'hospital', 'pharmacy', 'shelter'],
      required: true,
      index: true,
    },
    phone: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    open24x7: { type: Boolean, default: true },
    verified: { type: Boolean, default: true },
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const Place = mongoose.model('Place', placeSchema);
