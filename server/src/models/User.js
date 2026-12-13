import mongoose from 'mongoose';
import { encryptText, decryptText } from '../utils/crypto.js';

const refreshTokenSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const medicalInfoSchema = new mongoose.Schema(
  {
    bloodGroup: { type: String, default: '' },
    allergies: { type: String, default: '' },
    conditions: { type: String, default: '' },
    medications: { type: String, default: '' },
    emergencyNotes: { type: String, default: '' },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
      sparse: true,
    },
    phone: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['user', 'trusted', 'admin'],
      default: 'user',
    },
    language: {
      type: String,
      enum: ['en', 'hi', 'gu'],
      default: 'en',
    },
    theme: {
      type: String,
      enum: ['light', 'dark'],
      default: 'light',
    },
    silentSos: { type: Boolean, default: false },
    isBlocked: { type: Boolean, default: false },
    medicalInfo: {
      type: medicalInfoSchema,
      default: () => ({}),
    },
    pairingCode: {
      codeHash: { type: String, select: false },
      expiresAt: { type: Date },
    },
    refreshTokens: {
      type: [refreshTokenSchema],
      default: [],
      select: false,
    },
  },
  { timestamps: true }
);

userSchema.methods.setEncryptedMedicalInfo = function setEncryptedMedicalInfo(info = {}) {
  const current = this.getDecryptedMedicalInfo();
  const merged = {
    bloodGroup: info.bloodGroup !== undefined ? info.bloodGroup : current.bloodGroup,
    allergies: info.allergies !== undefined ? info.allergies : current.allergies,
    conditions: info.conditions !== undefined ? info.conditions : current.conditions,
    medications: info.medications !== undefined ? info.medications : current.medications,
    emergencyNotes: info.emergencyNotes !== undefined ? info.emergencyNotes : current.emergencyNotes,
  };
  this.medicalInfo = {
    bloodGroup: encryptText(merged.bloodGroup),
    allergies: encryptText(merged.allergies),
    conditions: encryptText(merged.conditions),
    medications: encryptText(merged.medications),
    emergencyNotes: encryptText(merged.emergencyNotes),
  };
};

userSchema.methods.getDecryptedMedicalInfo = function getDecryptedMedicalInfo() {
  const m = this.medicalInfo || {};
  return {
    bloodGroup: decryptText(m.bloodGroup),
    allergies: decryptText(m.allergies),
    conditions: decryptText(m.conditions),
    medications: decryptText(m.medications),
    emergencyNotes: decryptText(m.emergencyNotes),
  };
};

userSchema.methods.toSafeProfile = function toSafeProfile({ includeMedical = false } = {}) {
  const profile = {
    id: this._id,
    name: this.name,
    email: this.email || null,
    phone: this.phone || null,
    role: this.role,
    language: this.language,
    theme: this.theme,
    silentSos: this.silentSos,
    isBlocked: this.isBlocked,
    createdAt: this.createdAt,
  };
  if (includeMedical) {
    profile.medicalInfo = this.getDecryptedMedicalInfo();
  }
  return profile;
};

export const User = mongoose.model('User', userSchema);
