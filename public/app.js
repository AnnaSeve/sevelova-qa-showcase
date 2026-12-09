const byId = (id) => document.getElementById(id);
const currency = new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const search = byId('search');
const difficulty = byId('difficulty');
const cards = byId('cards');
const catalogStatus = byId('catalog-status');
const retry = byId('retry');
const hikePath = /^\/hikes\/([^/]+)\/?$/.exec(location.pathname);
const hikeId = hikePath?.[1];
const infoPages = { '/trailhead/about': ['about', 'About Trailhead'], '/trailhead/contact': ['contact', 'Contact'] };
const infoPage = infoPages[location.pathname.replace(/\/$/, '')];
const itineraryHeading = byId('hike-heading');
const itineraryStatus = byId('itinerary-status');
const itineraryContent = byId('itinerary-content');
const retryItinerary = byId('retry-itinerary');
const itineraryReserve = byId('itinerary-reserve');
const booking = byId('booking');
const form = byId('booking-form');
const guest = form.elements.namedItem('guest');
const quantity = form.elements.namedItem('quantity');
const saved = byId('saved');
const login = byId('login');
const loginForm = byId('login-form');
const account = byId('account');
const accountDetails = byId('account-details');
const loginError = byId('login-error');
const menuToggle = byId('menu-toggle');
const headerMenu = byId('header-menu');
const mobileMenu = byId('mobile-menu');
const compactNavigation = matchMedia('(max-width: 46rem)');

let trips = [];
let selectedTrip;
let itineraryTrip;
let catalogReady = false;
let signedIn = false;
let sessionReady;
let pendingReservation;

function renderAccount() {
  account.textContent = signedIn ? 'My account' : 'Sign in';
}

async function api(path, { method = 'GET', data } = {}) {
  const response = await fetch(path, {
    method,
    ...(data ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) } : {})
  });
  if (response.status === 204) return null;
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

function ensureSession() {
  sessionReady ??= api('/api/session').then(({ signedIn: active }) => {
    signedIn = active;
    renderAccount();
  }).catch((error) => {
    sessionReady = undefined;
    throw error;
  });
  return sessionReady;
}

async function refreshAvailability(tripId) {
  if (catalogReady) {
    try { trips = await api('/api/hikes'); } catch { /* The next load can refresh availability. */ }
    renderCatalog(tripId);
  } else if (itineraryTrip) {
    try { itineraryTrip = await api(`/api/hikes/${itineraryTrip.id}`); } catch { /* Keep the displayed hike. */ }
    updateItineraryAvailability();
  }
}

function renderCatalog(refocusTripId) {
  if (!catalogReady) return;
  const query = search.value.trim().toLowerCase();
  const filtered = trips.filter((trip) =>
    (!difficulty.value || trip.difficulty === difficulty.value) &&
    [trip.name, trip.region].some((value) => value.toLowerCase().includes(query))
  );
  catalogStatus.textContent = filtered.length === 0
    ? 'No hikes match your filters.'
    : `${filtered.length} ${filtered.length === 1 ? 'hike' : 'hikes'} found`;
  cards.replaceChildren(...filtered.map((trip) => {
    const card = byId('card').content.cloneNode(true);
    card.querySelector('article').dataset.tone = trip.id;
    card.querySelector('h3').textContent = trip.name;
    card.querySelector('.meta').textContent = `${trip.region} · ${trip.difficulty} · ${trip.distance} km`;
    card.querySelector('.description').textContent = trip.description;
    card.querySelector('.price').textContent = `${currency.format(trip.price)} / person`;
    const view = card.querySelector('.view-itinerary');
    view.setAttribute('aria-label', `View itinerary: ${trip.name}`);
    view.href = `/hikes/${encodeURIComponent(trip.id)}`;
    const button = card.querySelector('.reserve-trip');
    button.dataset.trip = trip.id;
    button.disabled = trip.available === 0;
    button.textContent = button.disabled ? 'Sold out' : 'Reserve';
    button.setAttribute('aria-label', `${button.textContent}: ${trip.name}`);
    button.addEventListener('click', () => openBooking(trip));
    return card;
  }));
  if (refocusTripId) {
    const action = [...cards.querySelectorAll('button')].find((button) => button.dataset.trip === refocusTripId);
    (action && !action.disabled ? action : byId('reservations')).focus();
  }
}

async function loadCatalog() {
  const restoreFocus = document.activeElement === retry;
  catalogStatus.textContent = 'Loading hikes…';
  retry.hidden = true;
  try {
    const response = await fetch('/api/hikes');
    if (!response.ok) throw new Error('Catalog unavailable');
    trips = await response.json();
    if (!Array.isArray(trips)) throw new Error('Invalid catalog');
    catalogReady = true;
    renderCatalog();
    if (restoreFocus) search.focus();
  } catch {
    catalogReady = false;
    catalogStatus.textContent = 'Hikes could not be loaded. Try again.';
    retry.hidden = false;
    if (restoreFocus) retry.focus();
  }
}

async function loadItinerary() {
  const restoreFocus = document.activeElement === retryItinerary;
  retryItinerary.hidden = true;
  itineraryStatus.textContent = 'Loading hike…';

  try {
    const response = await fetch(`/api/hikes/${hikeId}`);
    if (response.status === 404) {
      itineraryHeading.textContent = 'Hike not found';
      itineraryStatus.textContent = 'Choose another hike from the catalog.';
      if (restoreFocus) itineraryHeading.focus();
      return;
    }
    if (!response.ok) throw new Error('Itinerary unavailable');
    renderItinerary(await response.json());
    if (restoreFocus) itineraryHeading.focus();
  } catch {
    itineraryStatus.textContent = 'The hike could not be loaded. Try again.';
    retryItinerary.hidden = false;
    if (restoreFocus) retryItinerary.focus();
  }
}

function updateItineraryAvailability() {
  if (!itineraryTrip) return;
  const available = itineraryTrip.available;
  itineraryReserve.disabled = available === 0;
  itineraryReserve.textContent = available ? 'Reserve' : 'Sold out';
  byId('hike-availability').textContent = available
    ? `${available} ${available === 1 ? 'spot' : 'spots'} available`
    : 'No spots available';
}

function renderItinerary(details) {
  document.title = `${details.name} | Trailhead`;
  itineraryHeading.textContent = details.name;
  byId('hike-page').dataset.tone = details.id;
  byId('hike-region').textContent = details.region;
  byId('hike-description').textContent = details.description;
  byId('hike-difficulty').textContent = details.difficulty;
  byId('hike-distance').textContent = `${details.distance} km`;
  byId('hike-duration').textContent = details.duration;
  byId('hike-price').textContent = `${currency.format(details.price)} / person`;
  byId('itinerary-stops').replaceChildren(...details.itinerary.map((stop) => {
    const row = document.createElement('li');
    const time = document.createElement('time');
    const title = document.createElement('strong');
    const description = document.createElement('p');
    time.dateTime = stop.time;
    time.textContent = stop.time;
    title.textContent = stop.title;
    description.textContent = stop.description;
    row.append(time, title, description);
    return row;
  }));
  byId('itinerary-packing').textContent = details.packing;
  itineraryTrip = details;
  updateItineraryAvailability();
  itineraryContent.hidden = false;
  itineraryStatus.textContent = '';
}

retryItinerary.addEventListener('click', loadItinerary);
itineraryReserve.addEventListener('click', () => openBooking(itineraryTrip));

function validation(field, message) {
  byId(field.getAttribute('aria-describedby')).textContent = message;
  if (message) field.setAttribute('aria-invalid', 'true');
  else field.removeAttribute('aria-invalid');
}

function updateTotal() {
  const count = quantity.valueAsNumber;
  byId('total').textContent = Number.isInteger(count) && count >= 1 && count <= Number(quantity.max)
    ? `Total: ${currency.format(count * selectedTrip.price)}`
    : 'Total: —';
}

function openBooking(trip) {
  selectedTrip = trip;
  form.reset();
  pendingReservation = null;
  validation(guest, '');
  validation(quantity, '');
  byId('booking-error').textContent = '';
  byId('booking-heading').textContent = trip.name;
  const available = trip.available;
  quantity.max = available;
  byId('booking-capacity').textContent = `${available} spots available · ${currency.format(trip.price)} / person`;
  updateTotal();
  booking.showModal();
  guest.focus();
}

async function renderReservations(message = '') {
  const list = byId('saved-list');
  byId('saved-message').textContent = 'Loading reservations…';
  let entries;
  try {
    await ensureSession();
    entries = await api('/api/reservations');
  } catch {
    list.hidden = true;
    byId('saved-message').textContent = 'Could not load reservations. Try reopening this panel.';
    return;
  }
  byId('saved-message').textContent = message || (entries.length ? '' : 'You have no reservations.');
  list.hidden = entries.length === 0;
  list.replaceChildren(...entries.map((entry) => {
    const row = document.createElement('li');
    const details = document.createElement('span');
    details.textContent = `${entry.tripName} · ${entry.guest} · ${entry.quantity} ${entry.quantity === 1 ? 'guest' : 'guests'} · ${currency.format(entry.total)}`;
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'secondary';
    cancel.textContent = 'Cancel reservation';
    cancel.setAttribute('aria-label', `Cancel reservation: ${entry.tripName} for ${entry.guest}`);
    cancel.addEventListener('click', async () => {
      cancel.disabled = true;
      try {
        await api(`/api/reservations/${entry.id}`, { method: 'DELETE' });
      } catch {
        cancel.disabled = false;
        byId('saved-message').textContent = 'Could not cancel the reservation. Try again.';
        return;
      }
      await refreshAvailability();
      await renderReservations('Reservation cancelled.');
      saved.querySelector('.dialog-close').focus();
    });
    row.append(details, cancel);
    return row;
  }));
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const trip = selectedTrip;
  const submit = form.querySelector('[type="submit"]');
  const error = byId('booking-error');
  error.textContent = '';
  const count = quantity.valueAsNumber;
  const name = guest.value.trim();
  const guestError = name ? '' : 'Enter the lead guest’s name.';
  const quantityError = !trip.available ? 'This hike is sold out.'
    : !Number.isInteger(count) || count < 1 || count > trip.available ? `Enter a whole number from 1 to ${trip.available}.` : '';
  validation(guest, guestError);
  validation(quantity, quantityError);
  if (guestError || quantityError) {
    (guestError ? guest : quantity).focus();
    return;
  }

  if (pendingReservation?.guest !== name || pendingReservation?.quantity !== count) {
    pendingReservation = { id: crypto.randomUUID(), tripId: trip.id, guest: name, quantity: count };
  }
  submit.disabled = true;
  try {
    await ensureSession();
    await api('/api/reservations', { method: 'POST', data: pendingReservation });
  } catch (failure) {
    error.textContent = failure.message === 'capacity_unavailable'
      ? 'There are no longer enough spots. Close this form to see the latest availability.'
      : 'Could not save the reservation. Try again.';
    await refreshAvailability();
    return;
  } finally {
    submit.disabled = false;
  }

  booking.close();
  await refreshAvailability(trip.id);
  if (itineraryTrip && itineraryReserve.disabled) byId('reservations').focus();
  saved.showModal();
  renderReservations('Reservation confirmed.');
});

account.addEventListener('click', async () => {
  closeMobileMenu();
  await ensureSession().catch(() => {});
  if (signedIn) {
    byId('account-error').textContent = '';
    accountDetails.showModal();
    return;
  }
  loginForm.reset();
  loginError.textContent = '';
  login.showModal();
});

loginForm.addEventListener('input', () => {
  loginError.textContent = '';
});
loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const submit = loginForm.querySelector('[type="submit"]');
  submit.disabled = true;
  try {
    await ensureSession();
    const { signedIn: active } = await api('/api/session', { method: 'POST', data: Object.fromEntries(new FormData(loginForm)) });
    signedIn = active;
    renderAccount();
    loginForm.reset();
    login.close();
    account.focus();
  } catch (error) {
    loginError.textContent = error.message === 'invalid_credentials'
      ? 'Email or password is incorrect.' : 'Could not sign in. Try again.';
    loginForm.elements.namedItem('password').focus();
  } finally {
    submit.disabled = false;
  }
});

byId('sign-out').addEventListener('click', async () => {
  try {
    await api('/api/session', { method: 'DELETE' });
    signedIn = false;
    renderAccount();
    accountDetails.close();
    account.focus();
  } catch {
    byId('account-error').textContent = 'Could not sign out. Try again.';
  }
});

search.addEventListener('input', () => renderCatalog());
difficulty.addEventListener('change', () => renderCatalog());
byId('clear').addEventListener('click', () => {
  search.value = '';
  difficulty.value = '';
  renderCatalog();
});
retry.addEventListener('click', loadCatalog);
guest.addEventListener('input', () => validation(guest, ''));
quantity.addEventListener('input', () => {
  validation(quantity, '');
  updateTotal();
});
byId('reservations').addEventListener('click', () => {
  closeMobileMenu();
  renderReservations();
  saved.showModal();
});
function closeMobileMenu() {
  if (mobileMenu.open) mobileMenu.close();
}

menuToggle.addEventListener('click', () => {
  mobileMenu.showModal();
  menuToggle.setAttribute('aria-expanded', 'true');
});

mobileMenu.addEventListener('close', () => {
  if (!mobileMenu.open) menuToggle.setAttribute('aria-expanded', 'false');
});

function isBackdrop(event) {
  if (event.target !== mobileMenu) return false;
  const rect = mobileMenu.getBoundingClientRect();
  return event.clientX < rect.left || event.clientX >= rect.right ||
    event.clientY < rect.top || event.clientY >= rect.bottom;
}

let backdropPressed = false;
mobileMenu.addEventListener('pointerdown', (event) => {
  backdropPressed = isBackdrop(event);
});
mobileMenu.addEventListener('click', (event) => {
  if (backdropPressed && isBackdrop(event)) closeMobileMenu();
  backdropPressed = false;
});

function placeNavigation() {
  if (compactNavigation.matches) {
    const hadFocus = headerMenu.contains(document.activeElement);
    mobileMenu.append(headerMenu);
    if (hadFocus) menuToggle.focus();
  } else {
    const restoreFocus = mobileMenu.open || document.activeElement === menuToggle;
    closeMobileMenu();
    mobileMenu.after(headerMenu);
    if (restoreFocus) headerMenu.querySelector('[aria-current]').focus();
  }
}

compactNavigation.addEventListener('change', placeNavigation);

byId('contact-form').addEventListener('submit', (event) => {
  event.preventDefault();
  event.currentTarget.reset();
  byId('contact-status').textContent = 'Demo message accepted.';
});

renderAccount();
ensureSession().catch(() => {});
const activeNav = document.querySelector(`[data-nav="${infoPage?.[0] ?? 'hikes'}"]`);
activeNav.setAttribute('aria-current', hikeId ? 'location' : 'page');
placeNavigation();

if (infoPage) {
  // The server already sends each info page with its own title.
  const [id] = infoPage;
  byId(`${id}-page`).hidden = false;
} else if (hikeId) {
  byId('hike-page').hidden = false;
  loadItinerary();
} else {
  byId('catalog-page').hidden = false;
  loadCatalog();
}

// WebMCP: read-only tools for browsers with an in-page agent. The API is experimental, so it's feature-detected.
const modelContext = document.modelContext ?? navigator.modelContext;
if (typeof modelContext?.registerTool === 'function') {
  const asToolResult = async (path) => ({ content: [{ type: 'text', text: JSON.stringify(await api(path)) }] });
  const tools = [
    {
      name: 'list_trailhead_hikes',
      description: 'List the fictional hikes in the Trailhead demo with region, difficulty, distance in km, price in EUR per person and spots available now.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      execute: () => asToolResult('/api/hikes')
    },
    {
      name: 'get_trailhead_hike',
      description: 'Get one Trailhead demo hike with its duration, packing list and itinerary.',
      inputSchema: {
        type: 'object',
        properties: { id: { type: 'string', pattern: '^[a-z0-9-]+$', description: 'Hike id from list_trailhead_hikes, for example "ember".' } },
        required: ['id'],
        additionalProperties: false
      },
      annotations: { readOnlyHint: true },
      execute: ({ id }) => asToolResult(`/api/hikes/${encodeURIComponent(id)}`)
    }
  ];
  for (const tool of tools) {
    try {
      Promise.resolve(modelContext.registerTool(tool)).catch(() => {});
    } catch {
      // A failed registration must never break the demo.
    }
  }
}
