require('dotenv').config();

const express = require('express');
const cors = require('cors');
const http = require('http');
const mongoose = require('mongoose');
const Stripe = require('stripe');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const twilio = require('twilio');

const Order = require('./models/Order');
const ArchivedOrder = require('./models/ArchivedOrder');
const MenuItem = require('./models/MenuItem');

// Lightweight settings doc (single-row). Stored in Mongo collection: settings
const Settings = mongoose.model(
  'Settings',
  new mongoose.Schema(
    {
      storeHours: {
        type: Object,
        default: {
          mon: '7AM–3PM',
          tue: '7AM–3PM',
          wed: '7AM–3PM',
          thu: '7AM–5PM',
          fri: '7AM–5PM',
          sat: '8AM–3PM',
          sun: 'Closed',
        },
      },
      updatedAt: { type: Date, default: Date.now },
    },
    { collection: 'settings' }
  )
);

const app = express();

/* ==============================
   ENV / CONFIG
================================ */
const PORT = process.env.PORT || 4242;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:4200';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/newsound';

if (!process.env.STRIPE_SECRET_KEY) {
  console.warn('⚠️ STRIPE_SECRET_KEY is missing in .env');
}
if (!process.env.JWT_SECRET) {
  console.warn('⚠️ JWT_SECRET is missing in .env');
}

const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

/* ==============================
   CORS
================================ */
app.use(
  cors({
    origin: [FRONTEND_URL],
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  })
);

/* ==============================
   STRIPE WEBHOOK
   IMPORTANT: must be BEFORE express.json()
================================ */
app.post(
  '/webhook',
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    const sig = req.headers['stripe-signature'];

    let event;
    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET
      );
    } catch (err) {
      console.error('Webhook signature verification failed:', err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    try {
      if (event.type === 'checkout.session.completed') {
        const session = event.data.object;
        const orderId = session.metadata?.orderId;

        if (!orderId) {
          console.error('orderId missing in checkout session metadata');
          return res.json({ received: true });
        }

        // Store PaymentIntent ID for refunds
        const paymentIntentId = session.payment_intent || null;
        const checkoutSessionId = session.id || null;

        const updated = await Order.findOneAndUpdate(
          { orderId },
          {
            paymentStatus: 'paid',
            stripeCheckoutSessionId: session.id,
            stripePaymentIntentId: session.payment_intent,
          }
        );

        console.log('✅ Order marked paid:', orderId);

        // Send SMS to cafe
        if (twilioClient) {
          try {
            const message = await twilioClient.messages.create({
              body: `New order ${orderId} received!`,
              from: process.env.TWILIO_PHONE,
              to: process.env.CAFE_PHONE,
            });
            console.log('✅ SMS sent:', message.sid);
          } catch (err) {
            console.error('❌ SMS failed:', err.message);
          }
        }

        // WebSocket notify admin
        const io = app.get('io');
        if (io) io.emit('newOrder', orderId);

        // (Optional) You can also emit updated order payload:
        // if (io && updated) io.emit('orderUpdated', updated);
      }

      return res.json({ received: true });
    } catch (err) {
      console.error('❌ Webhook handler error:', err);
      return res.json({ received: true });
    }
  }
);

/* ==============================
   BODY PARSERS (AFTER webhook)
================================ */
app.use(express.json());

/* ==============================
   MONGODB CONNECTION
================================ */
mongoose
  .connect(MONGODB_URI)
  .then(() => console.log('✅ MongoDB connected'))
  .catch((err) => console.error('❌ MongoDB connection error:', err));

/* ==============================
   ADMIN AUTH MIDDLEWARE
================================ */
function adminAuth(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const token = authHeader.startsWith('Bearer ')
    ? authHeader.split(' ')[1]
    : authHeader;

  try {
    jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}


/* ==============================
   // ✅ Admin settings routes (protected)
================================ */


app.get('/admin/settings', adminAuth, async (req, res) => {
  try {
    let doc = await Settings.findOne({});
    if (!doc) doc = await Settings.create({});
    res.setHeader('Cache-Control', 'no-store');
    return res.json(doc);
  } catch (err) {
    console.error('❌ admin/settings GET error:', err);
    return res.status(500).json({ error: 'Failed to load settings' });
  }
});

app.patch('/admin/settings', adminAuth, async (req, res) => {
  try {
    const { storeHours } = req.body || {};

    let doc = await Settings.findOne({});
    if (!doc) doc = await Settings.create({});

    if (storeHours && typeof storeHours === 'object') {
      doc.storeHours = { ...(doc.storeHours || {}), ...storeHours };
    }

    doc.updatedAt = new Date();
    await doc.save();

    res.setHeader('Cache-Control', 'no-store');
    return res.json(doc);
  } catch (err) {
    console.error('❌ admin/settings PATCH error:', err);
    return res.status(500).json({ error: 'Failed to save settings' });
  }
});

/* ==============================
   // ✅ Admin settings routes (public)
================================ */

app.get('/public/settings', async (req, res) => {
  try {
    let doc = await Settings.findOne({});
    if (!doc) doc = await Settings.create({});
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ storeHours: doc.storeHours, updatedAt: doc.updatedAt });
  } catch (err) {
    console.error('❌ public/settings error:', err);
    return res.status(500).json({ error: 'Failed to load public settings' });
  }
});


// ==============================
// ADMIN MENU ITEMS (PROTECTED)
// ==============================

// List menu items (supports q/category/active)
app.get('/admin/menu-items', adminAuth, async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const category = String(req.query.category || '').trim();
    const active = String(req.query.active || '').trim(); // "true" | "false" | ""

    const filter = {};

    if (category) filter.category = category;
    if (active === 'true') filter.isActive = true;
    if (active === 'false') filter.isActive = false;

    if (q) {
      const safe = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(safe, 'i');
      filter.$or = [{ name: re }, { description: re }, { category: re }];
    }

    const items = await MenuItem.find(filter).sort({ category: 1, name: 1 });
    res.setHeader('Cache-Control', 'no-store');
    return res.json(items);
  } catch (err) {
    console.error('❌ /admin/menu-items GET error:', err);
    return res.status(500).json({ error: 'Failed to load menu items' });
  }
});

// Create menu item
app.post('/admin/menu-items', adminAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const created = await MenuItem.create({
      name: body.name || '',
      description: body.description || '',
      category: body.category || 'Uncategorized',
      price: Number(body.price || 0),
      isActive: body.isActive !== false,
      imageUrl: body.imageUrl || '',
      outOfStock: !!body.outOfStock,
      sortOrder: Number(body.sortOrder || 0),
    });

    res.setHeader('Cache-Control', 'no-store');
    return res.json(created);
  } catch (err) {
    console.error('❌ /admin/menu-items POST error:', err);
    return res.status(500).json({ error: 'Failed to create menu item' });
  }
});

// Update menu item
app.patch('/admin/menu-items/:id', adminAuth, async (req, res) => {
  try {
    const body = req.body || {};

    const updated = await MenuItem.findByIdAndUpdate(
      req.params.id,
      {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.category !== undefined ? { category: body.category } : {}),
        ...(body.price !== undefined ? { price: Number(body.price) } : {}),
        ...(body.isActive !== undefined ? { isActive: !!body.isActive } : {}),
        ...(body.imageUrl !== undefined ? { imageUrl: body.imageUrl } : {}),
        ...(body.outOfStock !== undefined ? { outOfStock: !!body.outOfStock } : {}),
        ...(body.sortOrder !== undefined ? { sortOrder: Number(body.sortOrder) } : {}),
      },
      { new: true }
    );

    if (!updated) return res.status(404).json({ error: 'Menu item not found' });

    res.setHeader('Cache-Control', 'no-store');
    return res.json(updated);
  } catch (err) {
    console.error('❌ /admin/menu-items PATCH error:', err);
    return res.status(500).json({ error: 'Failed to update menu item' });
  }
});

// Delete menu item
app.delete('/admin/menu-items/:id', adminAuth, async (req, res) => {
  try {
    const deleted = await MenuItem.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Menu item not found' });

    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true });
  } catch (err) {
    console.error('❌ /admin/menu-items DELETE error:', err);
    return res.status(500).json({ error: 'Failed to delete menu item' });
  }
});


/* ==============================
   CREATE CHECKOUT SESSION
================================ */
app.post('/create-checkout-session', async (req, res) => {
  try {
    const { items, customer } = req.body;

    const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const orderId = 'NSC-' + Date.now();

    const session = await stripe.checkout.sessions.create({
      line_items: items.map((item) => ({
        price_data: {
          currency: 'usd',
          product_data: { name: item.name },
          unit_amount: Math.round(item.price * 100),
        },
        quantity: item.quantity,
      })),
      mode: 'payment',
      success_url: `${FRONTEND_URL}/success?orderId=${orderId}`,
      cancel_url: `${FRONTEND_URL}/order`,
      metadata: { orderId },
    });

    await Order.create({
      orderId,
      items,
      total,
      customerName: customer?.name,
      phone: customer?.phone,
      orderType: customer?.type,
      paymentStatus: 'pending',
      orderStatus: 'pending',
      stripeCheckoutSessionId: session.id,
      stripePaymentIntentId: null, // filled in webhook
      stripeRefundId: null,
      refundStatus: 'none',
      refundedAt: null,
    });

    const io = app.get('io');
    if (io) io.emit('newOrder', orderId);

    return res.json({ url: session.url });
  } catch (error) {
    console.error('❌ create-checkout-session error:', error);
    return res.status(500).json({ error: error.message });
  }
});

/* ==============================
   GET ORDERS (PROTECTED)
================================ */
app.get('/orders', adminAuth, async (req, res) => {
  try {
    const status = String(req.query.status || 'active').toLowerCase();
    const search = String(req.query.search || '').trim();

    // Optional pagination (Admin Orders tab uses this)
    const hasPaging = req.query.page !== undefined || req.query.pageSize !== undefined;
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(200, Math.max(1, Number(req.query.pageSize || 25)));
    const skip = (page - 1) * pageSize;

    let filter = {};
    if (status === 'active') {
      filter = { orderStatus: { $in: ['pending', 'preparing', 'ready'] } };
    } else if (status === 'completed') {
      filter = { orderStatus: 'completed' };
    } else if (status === 'cancelled') {
      filter = { orderStatus: 'cancelled' };
    } else if (status === 'all') {
      filter = {};
    }

    if (search) {
      filter.$or = [
        { orderId: { $regex: search, $options: 'i' } },
        { customerName: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
      ];
    }

    // Backwards compat: some pages expect an array response (no paging)
    if (!hasPaging) {
      const orders = await Order.find(filter).sort({ createdAt: -1 });
      return res.json(orders);
    }

    const [total, orders] = await Promise.all([
      Order.countDocuments(filter),
      Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(pageSize),
    ]);

    return res.json({ page, pageSize, total, orders });
  } catch (error) {
    console.error('❌ orders error:', error);
    return res.status(500).json({ error: error.message });
  }
});

/* ==============================
   EXPORT ORDERS CSV (PROTECTED)
================================ */
app.get('/orders/export.csv', adminAuth, async (req, res) => {
  try {
    const status = String(req.query.status || 'active').toLowerCase();
    const search = String(req.query.search || '').trim();

    let filter = {};
    if (status === 'active') {
      filter = { orderStatus: { $in: ['pending', 'preparing', 'ready'] } };
    } else if (status === 'completed') {
      filter = { orderStatus: 'completed' };
    } else if (status === 'cancelled') {
      filter = { orderStatus: 'cancelled' };
    } else if (status === 'all') {
      filter = {};
    }

    if (search) {
      filter.$or = [
        { orderId: { $regex: search, $options: 'i' } },
        { customerName: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
      ];
    }

    const orders = await Order.find(filter).sort({ createdAt: -1 });

    const escape = (v) => {
      const s = String(v ?? '');
      if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
      return s;
    };

    const header = [
      'orderId',
      'createdAt',
      'customerName',
      'phone',
      'orderType',
      'paymentStatus',
      'orderStatus',
      'total',
      'items',
    ];

    const rows = [header.join(',')];

    for (const o of orders) {
      const itemsText = (o.items || [])
        .map((it) => {
          const base = `${it?.name || ''} x${it?.quantity || 0}`;
          const addOns = (it?.addOns || []).map((a) => a?.name).filter(Boolean);
          return addOns.length ? `${base} (+${addOns.join('|')})` : base;
        })
        .join(' ; ');

      rows.push(
        [
          escape(o.orderId),
          escape(o.createdAt ? new Date(o.createdAt).toISOString() : ''),
          escape(o.customerName),
          escape(o.phone),
          escape(o.orderType),
          escape(o.paymentStatus),
          escape(o.orderStatus),
          escape(o.total),
          escape(itemsText),
        ].join(',')
      );
    }

    const csv = rows.join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="orders.csv"');
    return res.status(200).send(csv);
  } catch (error) {
    console.error('❌ export.csv error:', error);
    return res.status(500).json({ error: error.message });
  }
});

/* ==============================
   REFUND HELPERS
================================ */
async function ensurePaymentIntentId(order) {
  if (order.stripePaymentIntentId) return order.stripePaymentIntentId;

  if (!order.stripeCheckoutSessionId) return null;

  const session = await stripe.checkout.sessions.retrieve(order.stripeCheckoutSessionId);
  const paymentIntentId = session.payment_intent || null;

  if (paymentIntentId) {
    order.stripePaymentIntentId = paymentIntentId;
    await order.save();
  }

  return paymentIntentId;
}

async function refundOrder(order, reason = 'requested_by_customer') {
  if (order.paymentStatus !== 'paid') {
    return { ok: false, message: 'Order is not paid. Cannot refund.' };
  }

  if (order.stripeRefundId || order.paymentStatus === 'refunded') {
    return { ok: false, message: 'Order has already been refunded.' };
  }

  const paymentIntentId = await ensurePaymentIntentId(order);
  if (!paymentIntentId) {
    return {
      ok: false,
      message:
        'Missing Stripe payment_intent. Refund must be handled manually in Stripe or ensure webhook saved payment_intent.',
    };
  }

  const refund = await stripe.refunds.create({
    payment_intent: paymentIntentId,
    reason,
  });

  order.paymentStatus = 'refunded';
  order.stripeRefundId = refund.id;
  order.refundStatus = refund.status || 'succeeded';
  order.refundedAt = new Date();

  await order.save();

  return { ok: true, refund };
}

/* ==============================
   UPDATE ORDER STATUS
================================ */
app.patch('/orders/:id/status', adminAuth, async (req, res) => {
  try {
    const { status } = req.body;

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    order.orderStatus = status;

    if (status === 'cancelled' && order.paymentStatus === 'paid') {
      const result = await refundOrder(order);
      if (!result.ok) {
        await order.save();
        return res.status(400).json({
          error: result.message,
          order,
        });
      }
    } else {
      await order.save();
    }

    const io = app.get('io');
    if (io) io.emit('orderUpdated', order);

    return res.json(order);
  } catch (error) {
    console.error('❌ update status error:', error);
    return res.status(500).json({ error: error.message });
  }
});

/* ==============================
   MANUAL REFUND ENDPOINT (PROTECTED)
================================ */
app.post('/orders/:id/refund', adminAuth, async (req, res) => {
  try {
    const { reason } = req.body || {};

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    const result = await refundOrder(order, reason || 'requested_by_customer');
    if (!result.ok) return res.status(400).json({ error: result.message, order });

    const io = app.get('io');
    if (io) io.emit('orderUpdated', order);

    return res.json({ message: 'Refund created', order, refund: result.refund });
  } catch (error) {
    console.error('❌ refund error:', error);
    return res.status(500).json({ error: error.message });
  }
});

/* ==============================
   ARCHIVE ORDERS
================================ */
app.post('/orders/archive-completed', adminAuth, async (req, res) => {
  try {
    const completedOrders = await Order.find({ orderStatus: 'completed' });

    if (completedOrders.length === 0) {
      return res.json({ message: 'No completed orders to archive' });
    }

    await ArchivedOrder.insertMany(completedOrders);
    await Order.deleteMany({ orderStatus: 'completed' });

    return res.json({ message: 'Completed orders archived successfully' });
  } catch (error) {
    console.error('❌ archive error:', error);
    return res.status(500).json({ error: error.message });
  }
});

/* ==============================
   NODE MAILER (configured)
================================ */
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

/* ==============================
   ADMIN LOGIN WITH JWT
================================ */
app.post('/admin/login', async (req, res) => {
  const { username, password } = req.body;

  if (
    username !== process.env.ADMIN_USERNAME ||
    password !== process.env.ADMIN_PASSWORD
  ) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = jwt.sign({ role: 'admin' }, process.env.JWT_SECRET, {
    expiresIn: '2h',
  });

  return res.json({ token });
});

/* ==============================
   TWILIO
================================ */
const twilioClient =
  process.env.TWILIO_SID && process.env.TWILIO_AUTH_TOKEN
    ? twilio(process.env.TWILIO_SID, process.env.TWILIO_AUTH_TOKEN)
    : null;

/* ==============================
   ANALYTICS DASHBOARD
================================ */
app.get('/analytics', adminAuth, async (req, res) => {
  const totalOrders = await Order.countDocuments();
  const completedOrders = await Order.countDocuments({ orderStatus: 'completed' });

  const revenueByDay = await Order.aggregate([
    { $match: { paymentStatus: 'paid' } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        total: { $sum: '$total' },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const totalRevenue = revenueByDay.reduce((sum, day) => sum + day.total, 0);

  return res.json({
    totalOrders,
    completedOrders,
    revenue: totalRevenue,
    revenueByDay,
  });
});

/* ==============================
   SETTINGS (STORE HOURS)
================================ */

// Admin: get settings (creates default doc if missing)
app.get('/settings', adminAuth, async (req, res) => {
  try {
    let doc = await Settings.findOne({});
    if (!doc) doc = await Settings.create({});
    return res.json(doc);
  } catch (error) {
    console.error('❌ settings get error:', error);
    return res.status(500).json({ error: error.message });
  }
});

// Admin: update settings
app.patch('/settings', adminAuth, async (req, res) => {
  try {
    const { storeHours } = req.body || {};

    let doc = await Settings.findOne({});
    if (!doc) doc = await Settings.create({});

    if (storeHours && typeof storeHours === 'object') {
      doc.storeHours = { ...(doc.storeHours || {}), ...storeHours };
    }

    doc.updatedAt = new Date();
    await doc.save();

    return res.json(doc);
  } catch (error) {
    console.error('❌ settings patch error:', error);
    return res.status(500).json({ error: error.message });
  }
});

// Public: read-only settings for website pages (no auth)
app.get('/public/settings', async (req, res) => {
  try {
    let doc = await Settings.findOne({});
    if (!doc) doc = await Settings.create({});
    return res.json({ storeHours: doc.storeHours, updatedAt: doc.updatedAt });
  } catch (error) {
    console.error('❌ public settings error:', error);
    return res.status(500).json({ error: error.message });
  }
});

/* ==============================
   GET MENU
================================ */
app.get('/menu', async (req, res) => {
  try {
    const items = await MenuItem.find({ isActive: true }).sort({
      category: 1,
      name: 1,
    });

    return res.json(items);
  } catch (error) {
    console.error('❌ menu error:', error);
    return res.status(500).json({ error: error.message });
  }
});



/* ==============================
   START SERVER + SOCKET.IO
================================ */
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: '*' },
});

io.on('connection', () => {
  console.log('✅ Admin connected via WebSocket');
});

app.set('io', io);

server.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});