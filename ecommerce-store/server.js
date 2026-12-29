require('dotenv').config();
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'ecommerce_store',
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true
});

app.use(express.json());
app.use(session({
  name: 'nova.sid',
  secret: process.env.SESSION_SECRET || 'change-this-session-secret-before-running',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 7 * 24 * 60 * 60 * 1000 }
}));
app.use(express.static(path.join(__dirname, 'public')));

const requireAuth = (req, res, next) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Please sign in to continue.' });
  next();
};

async function initializeDatabase() {
  await pool.query(`CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(80) NOT NULL,
    description TEXT NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    stock INT NOT NULL DEFAULT 0,
    emoji VARCHAR(12) DEFAULT '🛍️',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    total DECIMAL(10,2) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Confirmed',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    product_name VARCHAR(150) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    quantity INT NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id)
  )`);

  const [[{ count }]] = await pool.query('SELECT COUNT(*) AS count FROM products');
  if (count === 0) {
    const demo = [
      ['Everyday Sneakers','Fashion','Comfortable sneakers for everyday movement.',2499,18,'👟'],
      ['Minimal Backpack','Accessories','A practical backpack for work, college and travel.',1799,14,'🎒'],
      ['Wireless Headphones','Electronics','Wireless audio with a comfortable over-ear fit.',3299,12,'🎧'],
      ['Ceramic Coffee Set','Home','A simple ceramic set for your coffee moments.',899,25,'☕'],
      ['Classic Wrist Watch','Accessories','A timeless everyday wrist watch.',2199,9,'⌚'],
      ['Desk Lamp','Home','Warm and focused lighting for your workspace.',1299,16,'💡']
    ];
    await pool.query('INSERT INTO products(name,category,description,price,stock,emoji) VALUES ?', [demo]);
  }
}

app.get('/api/products', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT id,name,category,description,price,stock,emoji FROM products ORDER BY id');
    res.json(rows);
  } catch (e) { next(e); }
});
app.get('/api/products/:id', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT id,name,category,description,price,stock,emoji FROM products WHERE id=?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Product not found.' });
    res.json(rows[0]);
  } catch (e) { next(e); }
});

app.post('/api/auth/register', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!name || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8) {
      return res.status(400).json({ error: 'Enter your name, a valid email and a password of at least 8 characters.' });
    }
    const hash = await bcrypt.hash(password, 10);
    const [result] = await pool.query('INSERT INTO users(name,email,password_hash) VALUES(?,?,?)', [name,email,hash]);
    req.session.userId = result.insertId;
    res.status(201).json({ user: { id: result.insertId, name, email } });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'This email is already registered. Please sign in.' });
    next(e);
  }
});
app.post('/api/auth/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const [rows] = await pool.query('SELECT id,name,email,password_hash FROM users WHERE email=?', [email]);
    if (!rows.length || !(await bcrypt.compare(String(req.body.password || ''), rows[0].password_hash))) {
      return res.status(401).json({ error: 'Incorrect email or password.' });
    }
    req.session.userId = rows[0].id;
    res.json({ user: { id: rows[0].id, name: rows[0].name, email: rows[0].email } });
  } catch (e) { next(e); }
});
app.get('/api/auth/me', async (req, res, next) => {
  try {
    if (!req.session.userId) return res.json({ user: null });
    const [rows] = await pool.query('SELECT id,name,email FROM users WHERE id=?', [req.session.userId]);
    res.json({ user: rows[0] || null });
  } catch (e) { next(e); }
});
app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => res.json({ message: 'Signed out.' }));
});

app.post('/api/orders', requireAuth, async (req, res, next) => {
  const items = req.body.items;
  if (!Array.isArray(items) || !items.length) return res.status(400).json({ error: 'Your shopping bag is empty.' });
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    let total = 0;
    const validated = [];
    for (const item of items) {
      const quantity = Number(item.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) throw new Error('Each item quantity must be between 1 and 20.');
      const [rows] = await connection.query('SELECT id,name,price,stock FROM products WHERE id=? FOR UPDATE', [Number(item.id)]);
      if (!rows.length || rows[0].stock < quantity) throw new Error('A product is unavailable or does not have enough stock.');
      const product = rows[0];
      total += Number(product.price) * quantity;
      validated.push({ ...product, quantity });
    }
    const [order] = await connection.query('INSERT INTO orders(user_id,total,status) VALUES(?,?,?)', [req.session.userId,total,'Confirmed']);
    for (const item of validated) {
      await connection.query('INSERT INTO order_items(order_id,product_id,product_name,price,quantity) VALUES(?,?,?,?,?)',
        [order.insertId,item.id,item.name,item.price,item.quantity]);
      await connection.query('UPDATE products SET stock=stock-? WHERE id=?', [item.quantity,item.id]);
    }
    await connection.commit();
    res.status(201).json({ order: { id: order.insertId,total,status:'Confirmed' } });
  } catch (e) {
    await connection.rollback();
    res.status(400).json({ error: e.message });
  } finally { connection.release(); }
});
app.get('/api/orders', requireAuth, async (req, res, next) => {
  try {
    const [orders] = await pool.query('SELECT id,total,status,created_at FROM orders WHERE user_id=? ORDER BY created_at DESC', [req.session.userId]);
    for (const order of orders) {
      const [items] = await pool.query('SELECT product_name AS name,price,quantity FROM order_items WHERE order_id=?', [order.id]);
      order.items = items;
    }
    res.json(orders);
  } catch (e) { next(e); }
});

app.get('*', (req, res) => res.sendFile(path.join(__dirname,'public','index.html')));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong. Check the server and database configuration.' });
});

initializeDatabase()
  .then(() => app.listen(PORT, () => console.log('Nova Store running at http://localhost:' + PORT)))
  .catch(err => { console.error('Database initialization failed:', err.message); process.exit(1); });
