const $ = (s) => document.querySelector(s);
let products = [];
let cart = JSON.parse(localStorage.getItem('nova-cart') || '[]');
let user = null;
let authMode = 'register';
const money = n => '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 });
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

async function api(url, options = {}) {
  const response = await fetch('/api' + url, {
    credentials: 'same-origin',
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Request failed.');
  return data;
}
function toast(message) { $('#toast').textContent = message; }
function showModal(content) { $('#modal').innerHTML = '<section class="dialog">' + content + '</section>'; }
function closeModal() { $('#modal').innerHTML = ''; }

function drawProducts() {
  const query = $('#search').value.trim().toLowerCase();
  const category = $('#category').value;
  const filtered = products.filter(p =>
    (category === 'all' || p.category === category) &&
    (p.name.toLowerCase().includes(query) || p.description.toLowerCase().includes(query))
  );
  $('#grid').innerHTML = filtered.map(p => `
    <article class="card">
      <button class="product-open" onclick="details(${p.id})" aria-label="View ${escapeHtml(p.name)}">
        <div class="visual">${escapeHtml(p.emoji)}</div>
        <p class="muted">${escapeHtml(p.category)} · ${p.stock} in stock</p>
        <h3>${escapeHtml(p.name)}</h3>
      </button>
      <p class="muted">${escapeHtml(p.description)}</p>
      <span class="price">${money(p.price)}</span>
      <button onclick="addToBag(${p.id})" ${p.stock < 1 ? 'disabled' : ''}>Add to bag +</button>
    </article>`).join('') || '<p>No products found. Try another search.</p>';
}
function persistCart() {
  localStorage.setItem('nova-cart', JSON.stringify(cart));
  $('#count').textContent = cart.reduce((sum, item) => sum + item.quantity, 0);
}
function addToBag(id) {
  const product = products.find(p => p.id === id);
  if (!product || product.stock < 1) return toast('This product is currently out of stock.');
  const line = cart.find(item => item.id === id);
  if (line) line.quantity += 1;
  else cart.push({ id, quantity: 1 });
  persistCart();
  toast('Added to your bag.');
}
async function details(id) {
  try {
    const p = await api('/products/' + id);
    showModal(`
      <button class="close" onclick="closeModal()">×</button>
      <div class="detail-visual">${escapeHtml(p.emoji)}</div>
      <p class="muted">${escapeHtml(p.category)}</p>
      <h2>${escapeHtml(p.name)}</h2>
      <p>${escapeHtml(p.description)}</p>
      <h3>${money(p.price)}</h3>
      <p class="muted">${p.stock} available</p>
      <button onclick="addToBag(${p.id});closeModal()" ${p.stock < 1 ? 'disabled' : ''}>Add to bag</button>`);
  } catch (e) { toast(e.message); }
}
function openAuth(mode = 'register') {
  authMode = mode;
  const isRegister = mode === 'register';
  showModal(`
    <button class="close" onclick="closeModal()">×</button>
    <h2>${isRegister ? 'Create your account' : 'Welcome back'}</h2>
    <form id="authForm">
      ${isRegister ? '<label>Name</label><input name="name" required placeholder="Your name">' : ''}
      <label>Email</label><input name="email" type="email" required placeholder="you@example.com">
      <label>Password</label><input name="password" type="password" minlength="8" required placeholder="At least 8 characters">
      <button type="submit">${isRegister ? 'Register' : 'Sign in'}</button>
    </form>
    <p class="switch-auth">${isRegister ? 'Already registered?' : 'New to Nova Store?'}
      <a href="#" onclick="event.preventDefault();openAuth('${isRegister ? 'login' : 'register'}')">${isRegister ? 'Sign in' : 'Create account'}</a>
    </p>`);
  $('#authForm').onsubmit = async e => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    try {
      const data = await api('/auth/' + authMode, { method: 'POST', body: JSON.stringify(body) });
      user = data.user;
      closeModal();
      updateAuthButton();
      toast('Welcome, ' + user.name + '!');
    } catch (error) { toast(error.message); }
  };
}
function updateAuthButton() { $('#auth').textContent = user ? 'Sign out' : 'Sign in'; }
function openBag() {
  const lines = cart.map(item => {
    const p = products.find(x => x.id === item.id);
    return p ? `<div class="bag-line"><span>${escapeHtml(p.name)} × ${item.quantity}</span><b>${money(p.price * item.quantity)}</b><button onclick="removeFromBag(${p.id})">Remove</button></div>` : '';
  }).join('');
  const total = cart.reduce((sum, item) => sum + (products.find(p => p.id === item.id)?.price || 0) * item.quantity, 0);
  showModal(`
    <button class="close" onclick="closeModal()">×</button><h2>Your shopping bag</h2>
    ${lines || '<p>Your bag is empty.</p>'}
    <h3>Total: ${money(total)}</h3>
    <button onclick="checkout()" ${cart.length ? '' : 'disabled'}>Place order</button>`);
}
function removeFromBag(id) { cart = cart.filter(x => x.id !== id); persistCart(); openBag(); }
async function checkout() {
  if (!user) { closeModal(); return openAuth('login'); }
  try {
    const data = await api('/orders', { method: 'POST', body: JSON.stringify({ items: cart }) });
    cart = [];
    persistCart();
    products = await api('/products');
    drawProducts();
    closeModal();
    toast('Order #' + data.order.id + ' placed successfully · ' + money(data.order.total));
  } catch (e) { toast(e.message); }
}
async function showOrders() {
  if (!user) return openAuth('login');
  try {
    const orders = await api('/orders');
    showModal('<button class="close" onclick="closeModal()">×</button><h2>Your orders</h2>' +
      (orders.map(o => `<article class="order"><b>Order #${o.id}</b><p>${escapeHtml(o.status)} · ${money(o.total)}</p><small>${new Date(o.created_at).toLocaleString()}</small><ul>${o.items.map(i => `<li>${escapeHtml(i.name)} × ${i.quantity}</li>`).join('')}</ul></article>`).join('') || '<p>No orders yet.</p>'));
  } catch (e) { toast(e.message); }
}
$('#auth').onclick = async () => {
  if (!user) return openAuth('register');
  try { await api('/auth/logout', { method: 'POST' }); user = null; updateAuthButton(); toast('You have signed out.'); }
  catch (e) { toast(e.message); }
};
$('#cart').onclick = openBag;
$('#orders').onclick = showOrders;
$('#search').oninput = drawProducts;
$('#category').onchange = drawProducts;
(async function init() {
  try {
    products = await api('/products');
    [...new Set(products.map(p => p.category))].forEach(c => $('#category').add(new Option(c, c)));
    const data = await api('/auth/me');
    user = data.user;
    updateAuthButton();
    drawProducts();
    persistCart();
  } catch (e) { toast(e.message); }
})();
