const mongoose = require('mongoose');

const addOnSchema = new mongoose.Schema({
  name: String,
  price: Number
}, { _id: false });

const sizeSchema = new mongoose.Schema({
  label: String,
  price: Number
}, { _id: false });

const menuItemSchema = new mongoose.Schema({
  name: String,
  category: String,
  image: String,
  sizes: [sizeSchema],
  addOns: [addOnSchema],
  isActive: {
    type: Boolean,
    default: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('MenuItem', menuItemSchema);