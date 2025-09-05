/* Smart Event Booking Portal
   - All data persisted to localStorage
   - Admin panel: Ctrl+Shift+A
   - No page reloads: simple hash-based "routing"
*/

(() => {
  // --- Helpers & Keys ---
  const LS_EVENTS = 'aenexz_events_v1';
  const LS_BOOKINGS = 'aenexz_bookings_v1';
  const LS_THEME = 'aenexz_theme_v1';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  // --- Initial sample events (seed) ---
  const seedEvents = () => ([
    {
      id: 'ev-1',
      name: 'Sunset Music Night',
      category: 'Music',
      date: '2025-09-20',
      price: 299,
      seats: 120,
      description: 'Relaxed acoustic performances at golden hour.'
    },
    {
      id: 'ev-2',
      name: 'Tech Talk: AI Essentials',
      category: 'Tech',
      date: '2025-10-05',
      price: 0,
      seats: 80,
      description: 'Intro to modern AI for developers and students.'
    },
    {
      id: 'ev-3',
      name: 'Art & Coffee',
      category: 'Arts',
      date: '2025-09-30',
      price: 150,
      seats: 40,
      description: 'Paint, sip and learn from local artists.'
    }
  ]);

  // --- Storage Layer ---
  const readEvents = () => {
    const raw = localStorage.getItem(LS_EVENTS);
    if (!raw) {
      localStorage.setItem(LS_EVENTS, JSON.stringify(seedEvents()));
      return seedEvents();
    }
    try { return JSON.parse(raw); } catch (e) { localStorage.setItem(LS_EVENTS, JSON.stringify(seedEvents())); return seedEvents(); }
  };
  const writeEvents = (arr) => localStorage.setItem(LS_EVENTS, JSON.stringify(arr));

  const readBookings = () => {
    const raw = localStorage.getItem(LS_BOOKINGS) || '[]';
    try { return JSON.parse(raw); } catch(e) { return []; }
  };
  const writeBookings = (arr) => localStorage.setItem(LS_BOOKINGS, JSON.stringify(arr));

  // --- State ---
  let events = readEvents();
  let bookings = readBookings();
  let filteredCategory = 'all';
  let sortBy = 'date-asc';

  // --- DOM Refs ---
  const eventsList = $('#eventsList');
  const filterCategory = $('#filterCategory');
  const sortSelect = $('#sortBy');
  const themeToggle = $('#themeToggle');
  const viewBookingsBtn = $('#viewBookingsBtn');

  const bookingsView = $('#bookingsView');
  const bookingsList = $('#bookingsList');

  const homeView = $('#homeView');
  const eventDetailView = $('#eventDetailView');
  const eventDetail = $('#eventDetail');
  const notFoundView = $('#notFoundView');

  const modalOverlay = $('#modalOverlay');
  const bookingForm = $('#bookingForm');
  const modalTitle = $('#modalTitle');
  const bookerName = $('#bookerName');
  const ticketCount = $('#ticketCount');
  const modalMeta = $('#modalMeta');
  const modalClose = $('#modalClose');
  const modalCancel = $('#modalCancel');

  const adminPanel = $('#adminPanel');
  const adminClose = $('#adminClose');
  const adminEventForm = $('#adminEventForm');
  const adminEventList = $('#adminEventList');
  const adminClear = $('#adminClear');

  // --- Theme handling ---
  function applySavedTheme() {
    const saved = localStorage.getItem(LS_THEME) || 'light';
    document.documentElement.setAttribute('data-theme', saved === 'dark' ? 'dark' : 'light');
    themeToggle.textContent = saved === 'dark' ? '☀️' : '🌙';
    themeToggle.setAttribute('aria-pressed', saved === 'dark' ? 'true' : 'false');
  }
  themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    localStorage.setItem(LS_THEME, next);
    applySavedTheme();
  });
  applySavedTheme();

  // --- Utilities ---
  const formatDate = (d) => {
    if (!d) return '';
    const dt = new Date(d + 'T00:00:00');
    return dt.toLocaleDateString(undefined, { year:'numeric', month:'short', day:'numeric' });
  };

  // --- Filters & Sort UI population ---
  function populateCategoryFilter() {
    const cats = Array.from(new Set(events.map(e => e.category))).sort();
    filterCategory.innerHTML = '<option value="all">All Categories</option>' + cats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  }
  function escapeHtml(s){ return String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'); }

  // --- Rendering ---
  function renderEvents() {
    // apply filter & sort
    let out = events.slice();

    if (filteredCategory !== 'all') {
      out = out.filter(e => e.category === filteredCategory);
    }

    // sorting
    const [key, dir] = sortBy.split('-'); // e.g. date-asc
    out.sort((a,b) => {
      if (key === 'date') {
        const da = new Date(a.date), db = new Date(b.date);
        return dir === 'asc' ? da - db : db - da;
      } else if (key === 'price') {
        return dir === 'asc' ? a.price - b.price : b.price - a.price;
      }
      return 0;
    });

    // render
    eventsList.innerHTML = out.map(ev => `
      <article class="event-card" data-id="${ev.id}">
        <div>
          <div class="event-meta"><span class="badge">${escapeHtml(ev.category)}</span><strong class="muted">${formatDate(ev.date)}</strong></div>
          <h3 class="event-title">${escapeHtml(ev.name)}</h3>
          <p class="muted small">${escapeHtml(ev.description || '')}</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center;justify-content:space-between;margin-top:8px">
          <div class="muted small">₹${ev.price} • <strong>${ev.seats}</strong> seats</div>
          <div style="display:flex;gap:8px">
            <button class="btn ghost view-detail" data-id="${ev.id}">Details</button>
            <button class="btn primary book-now" data-id="${ev.id}" ${ev.seats<=0 ? 'disabled' : ''}>Book Now</button>
          </div>
        </div>
      </article>`).join('') || '<p class="muted">No events found.</p>';

    // attach handlers
    $$('.book-now', eventsList).forEach(b => b.addEventListener('click', openBookingModal));
    $$('.view-detail', eventsList).forEach(b => b.addEventListener('click', (e)=>{ const id = e.currentTarget.dataset.id; location.hash = '#event/'+id; }));
  }

  function renderBookings() {
    const bks = bookings.slice().sort((a,b)=> new Date(b.date) - new Date(a.date));
    bookingsList.innerHTML = bks.length ? bks.map(b=>{
      const ev = events.find(x=>x.id===b.eventId) || {name:'[deleted event]'};
      return `<div class="booking-card">
        <div>
          <div style="font-weight:700">${escapeHtml(ev.name)}</div>
          <div class="muted small">${formatDate(b.eventDate)} • ${b.tickets} ticket(s)</div>
          <div class="muted small">Booked by: ${escapeHtml(b.booker)}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end">
          <button class="btn ghost cancel-booking" data-id="${b.id}">Cancel</button>
        </div>
      </div>`
    }).join('') : '<p class="muted">You have no bookings yet.</p>';

    $$('.cancel-booking', bookingsList).forEach(btn => btn.addEventListener('click', cancelBooking));
  }

  // --- Booking modal logic ---
  let activeBookingEventId = null;
  function openBookingModal(e) {
    const id = e.currentTarget.dataset.id;
    const ev = events.find(x=>x.id===id);
    if (!ev) return alert('Event not found');
    activeBookingEventId = id;
    modalTitle.textContent = `Book: ${ev.name}`;
    modalMeta.textContent = `${formatDate(ev.date)} • ₹${ev.price} • ${ev.seats} seats available`;
    ticketCount.value = 1;
    bookerName.value = '';
    showModal();
  }
  function showModal(){
    modalOverlay.classList.remove('hidden');
    modalOverlay.setAttribute('aria-hidden','false');
    bookerName.focus();
  }
  function hideModal(){
    modalOverlay.classList.add('hidden');
    modalOverlay.setAttribute('aria-hidden','true');
    activeBookingEventId = null;
  }

  bookingForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const name = bookerName.value.trim();
    const tickets = Math.max(1, parseInt(ticketCount.value,10) || 1);
    if (!name) { alert('Please enter your name'); return; }
    const eventObj = events.find(x => x.id === activeBookingEventId);
    if (!eventObj) { alert('Event not found'); hideModal(); return; }
    if (tickets > eventObj.seats) { alert(`Only ${eventObj.seats} seats remaining`); return; }

    // create booking
    const booking = {
      id: 'bk-' + Date.now(),
      eventId: eventObj.id,
      booker: name,
      tickets,
      eventDate: eventObj.date,
      createdAt: new Date().toISOString()
    };
    bookings.push(booking);
    writeBookings(bookings);

    // update seats instantly
    eventObj.seats -= tickets;
    writeEvents(events);

    animateBookingSuccess(eventObj.name, tickets);
    hideModal();
    refreshApp();
    // Show bookings view after booking
    showView('bookings');
  });

  function animateBookingSuccess(name, tickets){
    // Minimal positive feedback — small alert or toast. Using alert to keep things simple.
    alert(`Booking confirmed for "${name}" (${tickets} ticket(s))`);
  }

  modalClose.addEventListener('click', hideModal);
  modalCancel.addEventListener('click', hideModal);
  modalOverlay.addEventListener('click', (e)=>{ if (e.target === modalOverlay) hideModal(); });
  document.addEventListener('keydown', (e)=>{ if (e.key === 'Escape') hideModal(); });

  // --- Cancel booking (and restore seats) ---
  function cancelBooking(e){
    const id = e.currentTarget.dataset.id;
    const idx = bookings.findIndex(b=>b.id===id);
    if (idx === -1) return;
    const b = bookings[idx];
    // restore seats to event (if exists)
    const ev = events.find(x=>x.id===b.eventId);
    if (ev) ev.seats += b.tickets;
    // remove booking
    bookings.splice(idx,1);
    writeBookings(bookings);
    writeEvents(events);
    refreshApp();
  }

  // --- Admin panel (keyboard shortcut) ---
  document.addEventListener('keydown', (e) => {
    // Ctrl + Shift + A
    if (e.ctrlKey && e.shiftKey && (e.key === 'A' || e.key === 'a')) {
      toggleAdmin(true);
    }
  });

  function toggleAdmin(show = !adminPanel.classList.contains('hidden')) {
    if (show) {
      adminPanel.classList.remove('hidden');
      populateAdminList();
    } else {
      adminPanel.classList.add('hidden');
    }
  }
  adminClose.addEventListener('click', ()=> toggleAdmin(false));

  function populateAdminList() {
    adminEventList.innerHTML = events.map(ev => `
      <div class="booking-card" style="align-items:center;">
        <div>
          <div style="font-weight:700">${escapeHtml(ev.name)}</div>
          <div class="muted small">${escapeHtml(ev.category)} • ${formatDate(ev.date)}</div>
        </div>
        <div style="display:flex;gap:6px">
          <button class="btn ghost admin-edit" data-id="${ev.id}">Edit</button>
          <button class="btn" style="background:${'var(--danger)'};color:white" data-id="${ev.id}" class="admin-delete">Delete</button>
        </div>
      </div>`).join('');

    $$('.admin-edit', adminEventList).forEach(b => b.addEventListener('click', (ev) => {
      const id = ev.currentTarget.dataset.id;
      const eobj = events.find(x=>x.id===id);
      if (!eobj) return;
      $('#adminEventId').value = eobj.id;
      $('#adminName').value = eobj.name;
      $('#adminCategory').value = eobj.category;
      $('#adminDate').value = eobj.date;
      $('#adminPrice').value = eobj.price;
      $('#adminSeats').value = eobj.seats;
    }));

    // Delete buttons need separate selection because we used inline styles
    adminEventList.querySelectorAll('button').forEach(btn=>{
      if (btn.textContent.trim().toLowerCase() === 'delete') {
        btn.addEventListener('click', (ev)=>{
          const id = ev.currentTarget.dataset.id;
          if (!confirm('Delete this event?')) return;
          const idx = events.findIndex(x=>x.id===id);
          if (idx>-1) {
            events.splice(idx,1);
            writeEvents(events);
            // remove any bookings for that event
            bookings = bookings.filter(b => b.eventId !== id);
            writeBookings(bookings);
            populateAdminList();
            refreshApp();
          }
        });
      }
    });
  }

  adminEventForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const id = $('#adminEventId').value || ('ev-' + Date.now());
    const name = $('#adminName').value.trim();
    const category = $('#adminCategory').value.trim();
    const date = $('#adminDate').value;
    const price = Number($('#adminPrice').value) || 0;
    const seats = parseInt($('#adminSeats').value,10) || 0;

    if (!name || !category || !date) { alert('Please complete required fields'); return; }

    const existing = events.find(x => x.id === id);
    if (existing) {
      existing.name = name; existing.category = category; existing.date = date;
      existing.price = price; existing.seats = seats;
    } else {
      events.push({ id, name, category, date, price, seats, description: '' });
    }
    writeEvents(events);
    adminEventForm.reset();
    $('#adminEventId').value = '';
    populateAdminList();
    refreshApp();
  });

  adminClear.addEventListener('click', ()=> {
    adminEventForm.reset();
    $('#adminEventId').value = '';
  });

  // --- Routing (hash-based) ---
  function showView(name){
    // hide all views then show the requested
    [homeView, bookingsView, eventDetailView, notFoundView].forEach(v => v.classList.add('hidden'));
    if (name === 'home') homeView.classList.remove('hidden');
    if (name === 'bookings') bookingsView.classList.remove('hidden');
    if (name === 'detail') eventDetailView.classList.remove('hidden');
    if (name === 'notfound') notFoundView.classList.remove('hidden');
  }

  function routeFromHash() {
    const hash = location.hash || '#';
    if (hash === '#' || hash === '' || hash === '#home') {
      showView('home');
      return;
    }
    if (hash === '#bookings') {
      showView('bookings');
      return;
    }
    if (hash.startsWith('#event/')) {
      const id = hash.split('/')[1];
      const ev = events.find(x=>x.id===id);
      if (!ev) { showView('notfound'); return; }
      showEventDetail(ev);
      return;
    }
    // default fallback
    showView('home');
  }
  window.addEventListener('hashchange', routeFromHash);

  // --- Event detail rendering ---
  function showEventDetail(ev){
    showView('detail');
    eventDetail.innerHTML = `
      <div class="event-card">
        <div>
          <div class="event-meta"><span class="badge">${escapeHtml(ev.category)}</span><strong class="muted">${formatDate(ev.date)}</strong></div>
          <h2>${escapeHtml(ev.name)}</h2>
          <p class="muted">${escapeHtml(ev.description || '')}</p>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div class="muted small">₹${ev.price} • <strong>${ev.seats}</strong> seats</div>
          <div style="display:flex;gap:8px">
            <button class="btn ghost" id="detailBack">Back</button>
            <button class="btn primary" id="detailBook" ${ev.seats<=0?'disabled':''}>Book Now</button>
          </div>
        </div>
      </div>
    `;
    $('#detailBack').addEventListener('click', ()=> location.hash = '#home');
    $('#detailBook').addEventListener('click', ()=> {
      activeBookingEventId = ev.id;
      modalTitle.textContent = `Book: ${ev.name}`;
      modalMeta.textContent = `${formatDate(ev.date)} • ₹${ev.price} • ${ev.seats} seats available`;
      showModal();
    });
  }

  // --- Refresh UI & handlers ---
  function refreshApp(){
    events = readEvents();
    bookings = readBookings();
    populateCategoryFilter();
    renderEvents();
    renderBookings();
    applySavedTheme();
  }

  // --- Listeners for filter & sort ---
  filterCategory.addEventListener('change', (e)=> {
    filteredCategory = e.target.value;
    renderEvents();
  });
  sortSelect.addEventListener('change', (e)=> {
    sortBy = e.target.value;
    renderEvents();
  });

  // Bookings view button
  viewBookingsBtn.addEventListener('click', ()=> {
    location.hash = '#bookings';
  });

  // Back from 404
  $('#nfBack').addEventListener('click', ()=> location.hash = '#home');

  // Back to home button on detail
  $('#backToHome').addEventListener('click', () => location.hash = '#home');

  // initial run
  populateCategoryFilter();
  renderEvents();
  renderBookings();
  routeFromHash();

  // expose small helper for debugging (optional)
  window.__AENEXZ = { events, bookings, refreshApp };

})();
