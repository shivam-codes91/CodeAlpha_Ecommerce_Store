# Task 1 — Simple E-commerce Store

Responsive full-stack storefront with product listings, search and category filters, product details, user registration/login, shopping cart, checkout/order processing, stock updates and order history.

## Run
```bash
npm install
npm start
```
Open http://localhost:3001. The server creates `data/store.json` and sample products automatically.

## API
- GET /api/products
- POST /api/auth/register
- POST /api/auth/login
- POST /api/auth/logout
- GET /api/auth/me
- POST /api/orders
- GET /api/orders

Passwords are hashed with bcrypt. This is an internship demo using JSON persistence and in-memory sessions; use a production database and persistent session store before deployment.
