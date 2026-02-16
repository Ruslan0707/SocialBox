# Pizza Time 🍕

Simple pizza shop website with cart and near-real payment flow.

## What is implemented

- Bright landing page + pizza menu
- Cart with quantity and total
- Checkout form
- Backend order creation endpoint
- Payment endpoint with 2 modes:
  - **Demo mode (default):** use card `4242 4242 4242 4242` and any valid `MM/YY + CVC`
  - **Stripe mode:** if `STRIPE_SECRET_KEY` is set, backend creates Stripe PaymentIntent

## Run locally

```bash
npm install
npm start
```

Open http://localhost:3000

## API

- `GET /api/menu`
- `POST /api/orders`
- `POST /api/payments/pay`

