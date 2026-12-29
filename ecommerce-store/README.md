# Task 1 — Simple E-commerce Store

A responsive full-stack e-commerce application built for the CodeAlpha Full Stack Development internship.

## Features
- Product catalogue with search and category filters
- Individual product details view
- User registration and login
- Password hashing with bcrypt
- Session-based authentication
- Shopping cart
- Server-side order processing and stock updates
- Customer order history
- MySQL storage for products, users and orders

## Technology
HTML5, CSS3, JavaScript, Node.js, Express.js and MySQL 8.

## Requirements
- Node.js 18+
- MySQL 8+

## Setup
1. Create a MySQL database:
   ```sql
   CREATE DATABASE ecommerce_store;
   ```
2. In this folder, copy the example environment file:
   ```bash
   cp .env.example .env
   ```
3. Edit `.env` and set your MySQL username/password and a long random session secret.
4. Install dependencies and run:
   ```bash
   npm install
   npm start
   ```
5. Open http://localhost:3001. The server creates the required tables and inserts demo products on first start.

## Environment variables
See `.env.example`. Never commit your real `.env` file or credentials.

## API
| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/products | List products |
| GET | /api/products/:id | Product details |
| POST | /api/auth/register | Register |
| POST | /api/auth/login | Login |
| GET | /api/auth/me | Current user |
| POST | /api/auth/logout | Logout |
| POST | /api/orders | Place order |
| GET | /api/orders | Customer order history |

## Task mapping
This project implements the assigned product listings, product details, shopping cart, order processing, user registration/login and database storage for products, users and orders.

## Security note
Passwords are hashed and order prices/stock are validated on the server. For production deployment, configure HTTPS, a strong session secret, persistent session storage, rate limiting, strict CORS, input validation and database backups.
