const mongoose = require('mongoose');

const DaySchema = new mongoose.Schema(
  {
    open: { type: String, default: '07:00' },
    close: { type: String, default: '16:00' },
    closed: { type: Boolean, default: false },
  },
  { _id: false }
);

const SettingsSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: 'default' },

    taxRate: { type: Number, default: 0 },

    notifications: {
      smsEnabled: { type: Boolean, default: false },
      emailEnabled: { type: Boolean, default: false },
    },

    storeHours: {
      mon: { type: DaySchema, default: () => ({}) },
      tue: { type: DaySchema, default: () => ({}) },
      wed: { type: DaySchema, default: () => ({}) },
      thu: { type: DaySchema, default: () => ({}) },
      fri: { type: DaySchema, default: () => ({}) },
      sat: { type: DaySchema, default: () => ({ open: '08:00', close: '14:00', closed: false }) },
      sun: { type: DaySchema, default: () => ({ open: '08:00', close: '14:00', closed: true }) },
    },

    autoArchiveDays: { type: Number, default: 14 },

    kitchen: {
      overdueMinutes: { type: Number, default: 15 },
      soundEnabled: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Settings', SettingsSchema);