'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STORE_KEY = 'estatehub_requests', STATUSES = ['New', 'Contacted', 'Completed', 'Cancelled'];
let key = sessionStorage.getItem('adminKey') || '', usingServer = true, data = [];

async function api(path, options = {}) {
    const res = await fetch(path, { ...options, headers: { 'Content-Type': 'application/json', 'x-admin-key': key } });
    if (res.status === 401) throw new Error('auth');
    if (!res.ok) throw new Error('http');
    return res.json();
}
async function load() {
    try { data = await api('/api/requests'); usingServer = true; }
    catch (e) {
        if (e.message === 'auth') throw e;
        usingServer = false;                                  // no Node server: use this browser's saved requests
        data = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    }
}
async function change(id, patch, remove) {
    if (usingServer) { await api('/api/requests/' + id, remove ? { method: 'DELETE' } : { method: 'PATCH', body: JSON.stringify(patch) }); await load(); }
    else {
        data = remove ? data.filter(r => r.id !== id) : data.map(r => r.id === id ? { ...r, ...patch } : r);
        localStorage.setItem(STORE_KEY, JSON.stringify(data));
    }
    render();
}
function render() {
    $('login').hidden = true; $('panel').hidden = false;
    $('mode').textContent = usingServer ? 'Saved in json/requests.json on the server.'
        : 'No Node server detected: showing requests saved in this browser only. Run "node server.js" to save them in json/requests.json.';
    const q = $('search').value.toLowerCase(), st = $('status-filter').value;
    const rows = data.slice().reverse().filter(r => (!st || r.status === st) && JSON.stringify(r).toLowerCase().includes(q));
    $('count').textContent = `(${rows.length} of ${data.length})`;
    $('rows').innerHTML = rows.map(r => `<tr>
        <td>${new Date(r.created).toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short' })}</td>
        <td>${esc(r.name)}</td><td><a href="tel:${esc(r.phone)}">${esc(r.phone)}</a></td>
        <td><a href="mailto:${esc(r.email)}">${esc(r.email)}</a></td><td>${esc(r.property)}</td><td>${esc(r.date)}</td>
        <td><select class="status" data-id="${esc(r.id)}">${STATUSES.map(s => `<option${s === r.status ? ' selected' : ''}>${s}</option>`).join('')}</select></td>
        <td><button data-del="${esc(r.id)}">Delete</button></td></tr>`).join('') || '<tr><td colspan="8">No viewing requests yet.</td></tr>';
}
$('rows').addEventListener('change', e => { if (e.target.classList.contains('status')) change(e.target.dataset.id, { status: e.target.value }); });
$('rows').addEventListener('click', e => { const id = e.target.dataset.del; if (id && confirm('Delete this request?')) change(id, null, true); });
['search', 'status-filter'].forEach(id => $(id).addEventListener('input', render));
$('logout').onclick = () => { sessionStorage.removeItem('adminKey'); location.reload(); };
$('csv').onclick = () => {
    const cell = v => '"' + String(v ?? '').replace(/"/g, '""').replace(/^([=+\-@])/, "'$1") + '"';
    const lines = [['Received', 'Name', 'Phone', 'Email', 'Property', 'Viewing date', 'Status'].join(',')]
        .concat(data.map(r => [r.created, r.name, r.phone, r.email, r.property, r.date, r.status].map(cell).join(',')));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' })); a.download = 'viewing-requests.csv'; a.click();
};
$('login').addEventListener('submit', async e => {
    e.preventDefault(); key = $('password').value; $('login-error').textContent = '';
    try { await load(); } catch (err) { $('login-error').textContent = 'Wrong password.'; return; }
    if (!usingServer && key !== 'admin123') { $('login-error').textContent = 'Wrong password.'; return; }
    sessionStorage.setItem('adminKey', key); render();
});
if (key) load().then(() => { if (usingServer || key === 'admin123') render(); }).catch(() => sessionStorage.removeItem('adminKey'));
