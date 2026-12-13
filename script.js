'use strict';
const $ = id => document.getElementById(id);
const ksh = n => 'KSh ' + Math.round(n).toLocaleString('en-KE');

/* ---------- picture fallback: if a photo cannot load, show the local drawing ---------- */
document.querySelectorAll('img[data-fallback]').forEach(img => {
    const swap = () => { if (!img.dataset.failed) { img.dataset.failed = '1'; img.src = img.dataset.fallback; } };
    img.addEventListener('error', swap);
    if (img.complete && img.naturalWidth === 0) swap();
});

/* ---------- property data comes from the cards ---------- */
const propertyCards = [...document.querySelectorAll('.property-card')];
const properties = propertyCards.map(c => ({
    card: c, name: c.dataset.name, location: c.dataset.location, price: Number(c.dataset.price),
    type: c.dataset.type, beds: Number(c.dataset.beds), baths: Number(c.dataset.baths), desc: c.dataset.desc
}));

// price comparison table and drop-down lists are built from the same data
const tableBody = $('price-rows');
properties.forEach(p => {
    const tr = document.createElement('tr');
    [p.name, p.location, p.type, p.beds, ksh(p.price)].forEach(v => { const td = document.createElement('td'); td.textContent = v; tr.appendChild(td); });
    p.row = tr; tableBody.appendChild(tr);
    ['selected-property', 'property-select'].forEach(id => {
        const o = document.createElement('option'); o.value = p.name; o.textContent = p.name + ' – ' + p.location; $(id).appendChild(o);
    });
});

/* ---------- SEARCH AND FILTER ---------- */
const searchButton = document.querySelector('.search-btn');
const locationInput = $('location'), minPriceInput = $('min-price'), maxPriceInput = $('max-price'), resetButton = $('reset-btn');
const searchMessage = $('search-message');
const noResults = document.createElement('p');
noResults.className = 'no-results'; noResults.textContent = 'No properties match your search. Try a different location or price range.'; noResults.hidden = true;
document.querySelector('.property-container').appendChild(noResults);

function runSearch() {
    const location = locationInput.value.toLowerCase().trim();
    const minPrice = Number(minPriceInput.value) || 0;
    const maxPrice = maxPriceInput.value === '' ? Infinity : Number(maxPriceInput.value);
    if (minPrice > maxPrice) { searchMessage.textContent = 'Minimum price cannot be higher than maximum price.'; return; }
    searchMessage.textContent = '';
    let shown = 0;
    properties.forEach(p => {
        const match = p.location.toLowerCase().includes(location) && p.price >= minPrice && p.price <= maxPrice;
        p.card.style.display = match ? 'flex' : 'none';
        p.row.style.display = match ? '' : 'none';
        if (match) shown++;
    });
    noResults.hidden = shown !== 0;
    const visible = properties.filter(p => p.row.style.display !== 'none');
    const cheapest = visible.length ? Math.min(...visible.map(p => p.price)) : 0;
    properties.forEach(p => p.row.classList.toggle('cheapest', visible.length > 1 && p.price === cheapest));
}
searchButton.addEventListener('click', runSearch);
[locationInput, minPriceInput, maxPriceInput].forEach(i => {
    i.addEventListener('input', runSearch);
    i.addEventListener('keydown', e => { if (e.key === 'Enter') runSearch(); });
});
resetButton.addEventListener('click', () => {
    locationInput.value = minPriceInput.value = maxPriceInput.value = '';
    runSearch();
});
runSearch();

/* ---------- VIEW PROPERTY DETAILS ---------- */
const dialog = $('property-dialog');
propertyCards.forEach(card => card.querySelector('.property-btn').addEventListener('click', e => {
    e.preventDefault();
    const p = properties.find(x => x.card === card);
    $('dialog-img').src = card.querySelector('img').src; $('dialog-img').alt = p.name;
    $('dialog-name').textContent = p.name; $('dialog-location').textContent = p.location; $('dialog-price').textContent = ksh(p.price);
    $('dialog-facts').textContent = `${p.type} · ${p.beds} bedroom${p.beds > 1 ? 's' : ''} · ${p.baths} bathroom${p.baths > 1 ? 's' : ''}`;
    $('dialog-desc').textContent = p.desc;
    $('dialog-book').onclick = () => { $('selected-property').value = p.name; dialog.close(); };
    dialog.showModal();
}));
$('dialog-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });

/* ---------- MORTGAGE CALCULATOR ---------- */
const priceInput = $('property-price'), depositInput = $('deposit-percent'), rateInput = $('interest-rate'), yearsInput = $('loan-years');
const monthlyPaymentDisplay = $('monthly-payment');

function calculate() {
    const price = Number(priceInput.value), depositPct = Number(depositInput.value);
    const rate = Number(rateInput.value), years = Number(yearsInput.value);
    let error = '';
    if (!(price >= 100000)) error = 'Enter a property price of at least KSh 100,000.';
    else if (!(depositPct >= 0 && depositPct <= 90)) error = 'Deposit must be between 0% and 90%.';
    else if (!(rate > 0 && rate <= 40)) error = 'Interest rate must be between 0.1% and 40%.';
    else if (!(years >= 1 && years <= 30)) error = 'Loan period must be between 1 and 30 years.';
    $('calc-error').textContent = error;
    if (error) {
        monthlyPaymentDisplay.textContent = 'Monthly Payment: KSh 0';
        ['calc-deposit', 'calc-loan', 'calc-interest', 'calc-total'].forEach(id => $(id).textContent = '–');
        return;
    }
    const deposit = price * depositPct / 100;
    const loan = price - deposit;                    // only the part after the deposit is borrowed
    const r = rate / 100 / 12, n = years * 12;
    const monthly = loan * r / (1 - Math.pow(1 + r, -n));
    monthlyPaymentDisplay.textContent = 'Monthly Payment: ' + ksh(monthly);
    $('calc-deposit').textContent = ksh(deposit);
    $('calc-loan').textContent = ksh(loan);
    $('calc-interest').textContent = ksh(monthly * n - loan);
    $('calc-total').textContent = ksh(monthly * n);
}
$('calculate-btn').addEventListener('click', calculate);
[priceInput, depositInput, rateInput, yearsInput].forEach(i => i.addEventListener('input', calculate));
$('property-select').addEventListener('change', e => {
    const p = properties.find(x => x.name === e.target.value);
    if (p) priceInput.value = p.price;
    calculate();
});
calculate();

/* ---------- PROPERTY VIEWING FORM ---------- */
const viewingForm = $('viewing-form'), phoneInput = $('customer-phone'), dateInput = $('viewing-date');
const STORE_KEY = 'estatehub_requests';
const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
dateInput.min = today;

// the phone box only accepts digits, up to 10
phoneInput.addEventListener('input', () => { phoneInput.value = phoneInput.value.replace(/\D/g, '').slice(0, 10); });

function validateForm() {
    const name = $('customer-name').value.trim().replace(/\s+/g, ' ');
    const errors = {
        'customer-name': name.length < 5 || name.split(' ').length < 2 ? 'Enter your full names (at least two names).' : '',
        'customer-email': !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test($('customer-email').value.trim()) ? 'Enter a valid email address.' : '',
        'customer-phone': !/^(07|01)\d{8}$/.test(phoneInput.value) ? 'Enter a Kenyan number of exactly 10 digits starting with 07 or 01.' : '',
        'selected-property': !$('selected-property').value ? 'Choose a property.' : '',
        'viewing-date': !dateInput.value ? 'Choose a viewing date.' : dateInput.value < today ? 'The date cannot be in the past.' : ''
    };
    for (const id in errors) {
        document.querySelector(`[data-error-for="${id}"]`).textContent = errors[id];
        $(id).classList.toggle('invalid', !!errors[id]);
    }
    return !Object.values(errors).some(Boolean);
}
Object.keys({ 'customer-name': 1, 'customer-email': 1, 'customer-phone': 1, 'selected-property': 1, 'viewing-date': 1 })
    .forEach(id => $(id).addEventListener('blur', validateForm));

async function saveRequest(request) {
    // 1. Saved to json/requests.json when the site is run with "node server.js"
    try {
        const res = await fetch('/api/requests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request) });
        if (res.ok) return;
        if (res.status === 400) throw new Error((await res.json()).error);
    } catch (err) {
        if (!(err instanceof TypeError)) throw err;       // a real validation error from the server
    }
    // 2. Otherwise (VS Code Live Server, plain file) keep it in this browser so the admin page can show it
    const all = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    all.push({ ...request, id: Date.now().toString(36), created: new Date().toISOString(), status: 'New' });
    localStorage.setItem(STORE_KEY, JSON.stringify(all));
}

viewingForm.addEventListener('submit', async event => {
    event.preventDefault();
    $('viewing-success').hidden = true;
    if (!validateForm()) { viewingForm.querySelector('.invalid').focus(); return; }
    const p = properties.find(x => x.name === $('selected-property').value);
    const request = {
        name: $('customer-name').value.trim().replace(/\s+/g, ' '), email: $('customer-email').value.trim(),
        country: 'Kenya', phone: phoneInput.value, property: p.name + ' – ' + p.location, date: dateInput.value
    };
    const button = viewingForm.querySelector('button[type=submit]'); button.disabled = true;
    try {
        await saveRequest(request);
        $('viewing-success').textContent = `Thank you, ${request.name.split(' ')[0]}! Your viewing request for ${p.name} has been received. An agent will call you on ${request.phone}.`;
        $('viewing-success').hidden = false;
        viewingForm.reset();
    } catch (err) {
        $('viewing-success').textContent = err.message; $('viewing-success').hidden = false;
    }
    button.disabled = false;
});
