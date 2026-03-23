const express = require('express');
const { prepareGet, prepareRun } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

let stripe = null;
try {
  if (process.env.STRIPE_SECRET_KEY && !process.env.STRIPE_SECRET_KEY.includes('your_stripe')) {
    stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
  }
} catch (e) {
  console.log('Stripe not configured');
}

const PLANS = {
  free: {
    name: 'Free', price: 0, maxFileSize: 10 * 1024 * 1024, maxConversions: 5,
    features: ['Basic PDF editing', 'PDF to text conversion', '5 conversions/day', '10MB max file size']
  },
  pro: {
    name: 'Pro', price: 999, priceId: 'price_pro_monthly', maxFileSize: 50 * 1024 * 1024, maxConversions: -1,
    features: ['All PDF tools', 'All conversions', 'Unlimited conversions', '50MB max file size', 'No watermarks', 'Priority support']
  },
  enterprise: {
    name: 'Enterprise', price: 2999, priceId: 'price_enterprise_monthly', maxFileSize: 200 * 1024 * 1024, maxConversions: -1,
    features: ['Everything in Pro', '200MB max file size', 'API access', 'Bulk processing', 'Custom branding', 'Dedicated support']
  }
};

// GET /api/payments/plans
router.get('/plans', (req, res) => {
  res.json({ plans: PLANS });
});

// POST /api/payments/create-checkout
router.post('/create-checkout', requireAuth, async (req, res) => {
  try {
    const { plan } = req.body;
    if (!plan || !PLANS[plan] || plan === 'free') {
      return res.status(400).json({ error: 'Valid paid plan required' });
    }

    if (!stripe) {
      const origin = req.headers.origin || process.env.FRONTEND_URL || 'http://localhost:3000';
      return res.json({
        url: `${origin}/dashboard?plan=${plan}&mock_checkout=true`,
        message: 'Stripe not configured — mock checkout',
        mock: true
      });
    }

    let customerId = req.user.stripe_customer_id;
    if (!customerId) {
      const customer = await stripe.customers.create({ email: req.user.email, metadata: { userId: req.user.id } });
      customerId = customer.id;
      prepareRun('UPDATE users SET stripe_customer_id = ? WHERE id = ?', [customerId, req.user.id]);
    }

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ['card'],
      line_items: [{ price: PLANS[plan].priceId, quantity: 1 }],
      mode: 'subscription',
      success_url: `${req.headers.origin || 'http://localhost:3000'}/dashboard?checkout=success`,
      cancel_url: `${req.headers.origin || 'http://localhost:3000'}/dashboard?checkout=cancelled`,
      metadata: { userId: req.user.id, plan }
    });

    res.json({ url: session.url, sessionId: session.id });
  } catch (error) {
    console.error('Checkout error:', error);
    res.status(500).json({ error: 'Failed to create checkout session' });
  }
});

// POST /api/payments/webhook
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  if (!stripe) return res.json({ received: true, mock: true });
  try {
    const sig = req.headers['stripe-signature'];
    const event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);

    if (event.type === 'checkout.session.completed') {
      const { userId, plan } = event.data.object.metadata;
      prepareRun('UPDATE users SET plan = ?, stripe_subscription_id = ? WHERE id = ?', [plan, event.data.object.subscription, userId]);
    } else if (event.type === 'customer.subscription.deleted') {
      prepareRun("UPDATE users SET plan = 'free', stripe_subscription_id = NULL WHERE stripe_subscription_id = ?", [event.data.object.id]);
    }

    res.json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(400).json({ error: 'Webhook processing failed' });
  }
});

// GET /api/payments/status
router.get('/status', requireAuth, (req, res) => {
  const user = prepareGet('SELECT plan, stripe_subscription_id FROM users WHERE id = ?', [req.user.id]);
  res.json({ plan: user.plan, planDetails: PLANS[user.plan], hasSubscription: !!user.stripe_subscription_id });
});

// POST /api/payments/mock-upgrade
router.post('/mock-upgrade', requireAuth, (req, res) => {
  const { plan } = req.body;
  if (!plan || !PLANS[plan]) return res.status(400).json({ error: 'Valid plan required' });
  prepareRun('UPDATE users SET plan = ? WHERE id = ?', [plan, req.user.id]);
  res.json({ message: `Upgraded to ${PLANS[plan].name}`, plan });
});

module.exports = router;
