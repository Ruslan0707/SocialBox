const path = require('path');
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3000;

const STRIPE_KEY = process.env.STRIPE_SECRET_KEY;
const stripe = STRIPE_KEY ? require('stripe')(STRIPE_KEY) : null;

const menu = [
  {
    id: 1,
    name: 'Margherita Classic',
    description: 'Tomato sauce, mozzarella, basil',
    price: 8.99,
    image:
      'https://images.unsplash.com/photo-1604382355076-af4b0eb60143?auto=format&fit=crop&w=1200&q=80'
  },
  {
    id: 2,
    name: 'Pepperoni Heat',
    description: 'Pepperoni, mozzarella, oregano',
    price: 11.5,
    image:
      'https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&w=1200&q=80'
  },
  {
    id: 3,
    name: 'BBQ Chicken',
    description: 'BBQ sauce, chicken, onion, cheddar',
    price: 12.75,
    image:
      'https://images.unsplash.com/photo-1594007654729-407eedc4be65?auto=format&fit=crop&w=1200&q=80'
  },
  {
    id: 4,
    name: 'Vegan Green',
    description: 'Spinach, olives, mushrooms, vegan cheese',
    price: 10.9,
    image:
      'https://images.unsplash.com/photo-1571407970349-bc81e7e96d47?auto=format&fit=crop&w=1200&q=80'
  }
];

const orders = new Map();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/menu', (req, res) => {
  res.json(menu);
});

app.post('/api/orders', (req, res) => {
  const { items = [], customer = {} } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'Cart is empty' });
  }

  const normalizedItems = items
    .map(({ id, qty }) => {
      const pizza = menu.find((m) => m.id === Number(id));
      const quantity = Number(qty) || 1;
      if (!pizza || quantity <= 0) return null;
      return {
        id: pizza.id,
        name: pizza.name,
        qty: quantity,
        unitPrice: pizza.price,
        lineTotal: Number((pizza.price * quantity).toFixed(2))
      };
    })
    .filter(Boolean);

  if (normalizedItems.length === 0) {
    return res.status(400).json({ message: 'No valid items in order' });
  }

  const total = Number(
    normalizedItems.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2)
  );

  const id = `PT-${Date.now()}`;
  const order = {
    id,
    items: normalizedItems,
    customer,
    total,
    status: 'created',
    createdAt: new Date().toISOString()
  };

  orders.set(id, order);
  res.status(201).json(order);
});

app.post('/api/payments/pay', async (req, res) => {
  const { orderId, cardNumber, exp, cvc } = req.body;
  const order = orders.get(orderId);

  if (!order) {
    return res.status(404).json({ message: 'Order not found' });
  }

  if (order.status === 'paid') {
    return res.json({ message: 'Order already paid', order });
  }

  // Stripe mode (real payments in test/live mode if API key is configured).
  if (stripe) {
    try {
      const paymentIntent = await stripe.paymentIntents.create({
        amount: Math.round(order.total * 100),
        currency: 'usd',
        automatic_payment_methods: { enabled: true },
        metadata: { orderId: order.id }
      });

      order.status = 'paid';
      order.payment = {
        provider: 'stripe',
        paymentIntentId: paymentIntent.id,
        clientSecret: paymentIntent.client_secret,
        paidAt: new Date().toISOString()
      };

      return res.json({
        message: 'Payment created via Stripe. Confirm on frontend with Stripe Elements.',
        order
      });
    } catch (error) {
      return res.status(500).json({
        message: 'Stripe payment failed',
        error: error.message
      });
    }
  }

  // Demo mode fallback when Stripe key is not set.
  const normalizedCard = String(cardNumber || '').replace(/\s+/g, '');
  const demoCard = '4242424242424242';
  const validExpiry = /^\d{2}\/\d{2}$/.test(String(exp || '').trim());
  const validCvc = /^\d{3,4}$/.test(String(cvc || '').trim());

  if (normalizedCard !== demoCard || !validExpiry || !validCvc) {
    return res.status(402).json({
      message:
        'Demo payment declined. Use card 4242 4242 4242 4242 with any valid exp/cvc.'
    });
  }

  order.status = 'paid';
  order.payment = {
    provider: 'demo',
    maskedCard: `**** **** **** ${normalizedCard.slice(-4)}`,
    paidAt: new Date().toISOString()
  };

  res.json({ message: 'Demo payment successful', order });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`Pizza Time server is running on http://localhost:${port}`);
});
