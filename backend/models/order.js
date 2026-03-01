const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  orderId: String,
  items: Array,
  total: Number,
  customerName: String,
  phone: String,
  orderType: String,

  // Payment + fulfillment
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'refunded'],
    default: 'pending'
  },
  orderStatus: {
    type: String,
    enum: ['pending', 'preparing', 'ready', 'completed', 'cancelled'],
    default: 'pending'
  },

  // Stripe identifiers (needed for real refunds)
  stripeCheckoutSessionId: {
    type: String,
    default: null
  },
  stripePaymentIntentId: {
    type: String,
    default: null
  },

  // Refund tracking
  stripeRefundId: {
    type: String,
    default: null
  },
  refundStatus: {
    type: String,
    enum: ['none', 'pending', 'succeeded', 'failed', 'canceled', 'requires_action'],
    default: 'none'
  },
  refundedAt: {
    type: Date,
    default: null
  },

  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Order', orderSchema);