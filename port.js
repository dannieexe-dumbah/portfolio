// ---------- reveal on scroll ----------
const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        io.unobserve(e.target);
    });
}, { threshold: 0.15 });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

// ---------- commission form → opens an email draft ----------
const EMAIL = 'flowerskiesmp3@gmail.com';   // commission email (form + email buttons)
document.getElementById('orderForm').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const subject = `Commission request: ${f.get('type')} (${f.get('render')})`;
    const body = `Hi Danya!\n\nName: ${f.get('name')}\nType: ${f.get('type')}\nRendering: ${f.get('render')}\n\nIdea:\n${f.get('idea')}`;
    chooseEmail(subject, body);
});

// Some types don't come in every finish, so the rendering dropdown only shows what's offered:
//   Background only → no Lineart · Chibi → Fully rendered only.
// If the picked finish isn't offered, it switches to the first one that is.
const orderForm = document.getElementById('orderForm');
const typeSelect = orderForm.elements.type;
const renderSelect = orderForm.elements.render;
const NOT_OFFERED = { 'Background only': ['Lineart'], 'Chibi': ['Lineart', 'Solid / simple'] };
const syncRenderOptions = () => {
    const off = NOT_OFFERED[typeSelect.value] || [];
    [...renderSelect.options].forEach(o => {
        const hide = off.includes(o.value);
        o.hidden = hide;
        o.disabled = hide;   // disabled too, for browsers that ignore hidden <option>s
    });
    if (renderSelect.selectedOptions[0]?.disabled) {
        renderSelect.value = [...renderSelect.options].find(o => !o.disabled).value;
    }
};
typeSelect.addEventListener('change', syncRenderOptions);
syncRenderOptions();

// ---------- email chooser ----------
// Email buttons and the request form open a small popup:
// open in Gmail (browser) · open in your mail app · copy the address.
const emailBox = document.createElement('dialog');
emailBox.className = 'email-box';
emailBox.innerHTML = `
    <div class="email-panel">
        <button class="email-close" type="button" aria-label="Close">×</button>
        <h3>send me an email</h3>
        <p class="email-address">${EMAIL}</p>
        <div class="email-options">
            <a class="email-opt" data-opt="gmail" target="_blank" rel="noopener">open in Gmail</a>
            <a class="email-opt" data-opt="app">open in mail app</a>
            <button class="email-opt" type="button" data-opt="copy">copy address</button>
        </div>
    </div>`;
document.body.appendChild(emailBox);
const gmailOpt = emailBox.querySelector('[data-opt="gmail"]');
const appOpt = emailBox.querySelector('[data-opt="app"]');
const copyOpt = emailBox.querySelector('[data-opt="copy"]');

function chooseEmail(subject = '', body = '') {
    const q = new URLSearchParams({ view: 'cm', fs: '1', to: EMAIL });
    if (subject) q.set('su', subject);
    if (body) q.set('body', body);
    gmailOpt.href = `https://mail.google.com/mail/?${q}`;
    const mq = [subject && `subject=${encodeURIComponent(subject)}`, body && `body=${encodeURIComponent(body)}`].filter(Boolean).join('&');
    appOpt.href = `mailto:${EMAIL}${mq ? '?' + mq : ''}`;
    copyOpt.textContent = 'copy address';
    emailBox.showModal();
}

copyOpt.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(EMAIL); }
    catch {                                   // older browsers: select-and-copy fallback
        const t = Object.assign(document.createElement('textarea'), { value: EMAIL });
        emailBox.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
    }
    copyOpt.textContent = 'copied ✓';
    setTimeout(() => emailBox.close(), 900);
});
gmailOpt.addEventListener('click', () => emailBox.close());
appOpt.addEventListener('click', () => setTimeout(() => emailBox.close(), 100));
emailBox.querySelector('.email-close').addEventListener('click', () => emailBox.close());
emailBox.addEventListener('click', e => { if (e.target === emailBox) emailBox.close(); });

// footer + hero email links open the chooser (the plain mailto stays as a no-JS fallback)
document.querySelectorAll('.email-link, a[aria-label="Email"]').forEach(a => {
    a.href = `mailto:${EMAIL}`;
    a.addEventListener('click', e => { e.preventDefault(); chooseEmail(); });
});

// header logo → smooth scroll to the very top (no #hash jump)
document.getElementById('logoTop').addEventListener('click', e => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: 'smooth' });
});

// ---------- auto-hiding header ----------
// scroll down → header slides up · cursor near top of window → slides back down
// (touch screens have no cursor, so scrolling up reveals it there)
const nav = document.querySelector('.nav');
const isTouch = matchMedia('(hover: none)').matches;
let lastY = window.scrollY;
const HIDE_AFTER = 3000;   // ms the header stays down when you're not at the top
let hideTimer = null;
let overNav = false;

const hideNav = () => {
    if (nav.classList.contains('menu-open')) return; // keep the header down while the menu is open
    clearTimeout(hideTimer); nav.classList.add('nav-hidden');
};
const showNav = () => {
    nav.classList.remove('nav-hidden');
    clearTimeout(hideTimer);
    // away from the top of the page → slide back up after a few seconds
    // (paused while the cursor is on the header)
    if (window.scrollY >= 80 && !overNav) hideTimer = setTimeout(hideNav, HIDE_AFTER);
};
nav.addEventListener('mouseenter', () => { overNav = true; clearTimeout(hideTimer); });
nav.addEventListener('mouseleave', () => { overNav = false; showNav(); });

window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (y < 80) { clearTimeout(hideTimer); nav.classList.remove('nav-hidden'); } // always visible at the very top
    else if (y > lastY + 4) hideNav();           // scrolling down
    else if (isTouch && y < lastY - 4) showNav(); // scrolling up on phones
    lastY = y;
}, { passive: true });

document.addEventListener('mousemove', e => {
    if (e.clientY < 70 && nav.classList.contains('nav-hidden')) showNav();
});

document.getElementById('year').textContent = new Date().getFullYear();

// ---------- art lightbox ----------
// Any .art slot with an <img> inside opens the full, uncropped picture.
// If the slot sits in a rendering tile, the WHOLE tile (art + heading) is the button.
// In the expanded view it works like a normal photo viewer:
//   click to zoom in on that spot · drag to move around · click again to zoom out
//   scroll wheel / pinch to zoom in and out · Esc, × or clicking outside closes.
const lightbox = document.createElement('dialog');
lightbox.className = 'lightbox';
lightbox.innerHTML =
    '<div class="lb-stage"><img alt="" draggable="false"></div>' +
    '<p class="lb-hint">click to zoom · drag to move · scroll to zoom · esc to close</p>' +
    '<button class="lightbox-close" aria-label="Close">×</button>';
document.body.appendChild(lightbox);
const lightboxImg = lightbox.querySelector('img');
const stage = lightbox.querySelector('.lb-stage');

const CLICK_ZOOM = 2, MAX_ZOOM = 6;
let s = 1, tx = 0, ty = 0;              // current scale and offset (px)

const render = (animate = true) => {
    stage.classList.toggle('no-anim', !animate);
    lightboxImg.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
    stage.classList.toggle('zoomed', s > 1);
};
const clamp = () => {                    // never let the drawing slide off its frame
    const w = stage.clientWidth, h = stage.clientHeight;
    tx = Math.min(0, Math.max(w - w * s, tx));
    ty = Math.min(0, Math.max(h - h * s, ty));
};
const zoomAt = (next, cx, cy, animate = true) => { // keep the point under (cx, cy) in place
    next = Math.min(MAX_ZOOM, Math.max(1, next));
    tx = cx - (cx - tx) * (next / s);
    ty = cy - (cy - ty) * (next / s);
    s = next;
    if (s <= 1.01) { s = 1; tx = 0; ty = 0; }
    clamp();
    render(animate);
};
const reset = () => { s = 1; tx = 0; ty = 0; render(false); };
const local = e => {
    const r = stage.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
};

const openLightbox = (src, alt = '') => {
    lightboxImg.src = src;
    lightboxImg.alt = alt;
    reset();
    lightbox.showModal();
};

document.querySelectorAll('.art').forEach(slot => {
    const img = slot.querySelector('img');
    if (!img || slot.closest('.card-mature')) return;  // keep blurred 18+ previews closed
    if (slot.closest('[data-gallery]')) return;         // cards with a gallery open that instead
    const target = slot.closest('.tile') || slot;
    target.classList.add('art-zoom');
    target.setAttribute('role', 'button');
    target.setAttribute('tabindex', '0');
    target.setAttribute('aria-label', 'View full image' + (img.alt ? ': ' + img.alt : ''));
    const open = () => openLightbox(img.currentSrc || img.src, img.alt);
    target.addEventListener('click', open);
    target.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
    });
});

// drag to pan, pinch to zoom
const pointers = new Map();
let dragged = false, pinchDist = 0;
stage.addEventListener('pointerdown', e => {
    stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    dragged = false;
    if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinchDist = Math.hypot(a[0] - b[0], a[1] - b[1]);
    }
});
stage.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    const [px, py] = pointers.get(e.pointerId);
    const dx = e.clientX - px, dy = e.clientY - py;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) {           // pinch
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        const r = stage.getBoundingClientRect();
        zoomAt(s * d / pinchDist, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top, false);
        pinchDist = d;
        dragged = true;
        return;
    }
    if (!dragged && Math.hypot(dx, dy) < 3) return;
    dragged = true;
    if (s > 1) {                         // drag
        stage.classList.add('dragging');
        tx += dx; ty += dy;
        clamp();
        render(false);
    }
});
const endPointer = e => {
    pointers.delete(e.pointerId);
    if (!pointers.size) stage.classList.remove('dragging');
};
stage.addEventListener('pointerup', endPointer);
stage.addEventListener('pointercancel', endPointer);

// click (without dragging) toggles zoom
stage.addEventListener('click', e => {
    e.stopPropagation();                 // clicks on the drawing never close the viewer
    if (dragged) return;
    if (s > 1) { s = 1; tx = 0; ty = 0; render(); }
    else zoomAt(CLICK_ZOOM, ...local(e));
});

// scroll wheel / trackpad zoom towards the cursor
stage.addEventListener('wheel', e => {
    e.preventDefault();
    zoomAt(s * Math.exp(-e.deltaY * 0.0025), ...local(e), false);
}, { passive: false });

lightbox.addEventListener('click', () => lightbox.close());
lightbox.addEventListener('close', reset);

// ---------- 18+ spoiler ----------
// The mature card's picture is hidden until clicked. Once revealed it slowly
// covers itself again after 5 seconds (or straight away if clicked again).
// The 5 seconds only count while the cursor is off the card.
const RESPOILER_AFTER = 5000;
document.querySelectorAll('.spoiler:not(.coming-soon)').forEach(card => { // (the "coming soon" card has nothing to reveal yet)
    // the countdown pauses while the cursor is on the card and resumes when it leaves
    let timer, remaining = 0, startedAt = 0, hovering = false;
    const startCountdown = () => {
        clearTimeout(timer);
        startedAt = Date.now();
        timer = setTimeout(() => set(false, true), remaining);
    };
    const set = (on, slow = false) => {
        clearTimeout(timer);
        card.classList.toggle('slow-hide', slow);
        card.classList.toggle('revealed', on);
        card.setAttribute('aria-pressed', on);
        card.setAttribute('aria-label', on ? 'Mature content, 18+ only. Click to hide' : 'Mature content, 18+ only. Click to reveal');
        remaining = on ? RESPOILER_AFTER : 0;
        if (on && !hovering) startCountdown();
    };
    // (mouse only: on phones a tap isn't a hover, so the timer just runs)
    card.addEventListener('pointerenter', e => {
        if (e.pointerType !== 'mouse') return;
        hovering = true;
        if (remaining > 0) { clearTimeout(timer); remaining = Math.max(0, remaining - (Date.now() - startedAt)); }
    });
    card.addEventListener('pointerleave', e => {
        if (e.pointerType !== 'mouse') return;
        hovering = false;
        if (card.classList.contains('revealed') && remaining > 0) startCountdown();
    });
    const toggle = () => set(!card.classList.contains('revealed'));
    card.addEventListener('click', toggle);
    card.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
    });
});

// ---------- phones: focus follows scrolling ----------
// Touch screens have no hover, so whichever tile/card sits in the middle of the
// screen gets the same "in focus" look (ring + others softly faded) as you scroll.
// Text that says "click" also becomes "tap".
if (matchMedia('(hover: none)').matches) {
    const groups = [...document.querySelectorAll('.bento, .cards')].map(g => [...g.children]);
    let queued = false;
    const updateFocus = () => {
        queued = false;
        const mid = innerHeight / 2;
        groups.forEach(items => {
            const current = items.find(el => {
                const r = el.getBoundingClientRect();
                return r.top < mid && r.bottom > mid;
            });
            items.forEach(el => el.classList.toggle('in-focus', el === current));
        });
    };
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(updateFocus); } }, { passive: true });
    addEventListener('resize', updateFocus);
    updateFocus();

    document.querySelectorAll('.spoiler-hint').forEach(el => el.textContent = 'tap to reveal');
    const hint = document.querySelector('.lb-hint');
    if (hint) hint.textContent = 'tap to zoom · drag to move · pinch to zoom · tap outside to close';
    document.documentElement.classList.add('touch');
}

// ---------- phones: menu ----------
const menuBtn = document.querySelector('.menu-btn');
const setMenu = open => {
    nav.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', open);
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (open) { clearTimeout(hideTimer); nav.classList.remove('nav-hidden'); }
};
menuBtn.addEventListener('click', e => { e.stopPropagation(); setMenu(!nav.classList.contains('menu-open')); });
document.querySelectorAll('.mobile-menu a').forEach(a => a.addEventListener('click', () => setMenu(false)));
document.addEventListener('click', e => { if (!nav.contains(e.target)) setMenu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
matchMedia('(min-width: 641px)').addEventListener('change', e => { if (e.matches) setMenu(false); });

// ---------- phones: neon shows up by itself every 5–8 seconds ----------
if (matchMedia('(hover: none)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // one shared rhythm: each round picks a length of 5–8 s; the glow stays on that long,
    // then rests just as long. The header logo leads, the other glows follow a little later.
    const nextIn = () => 5000 + Math.random() * 3000;
    const FOLLOW_DELAY = 1600;                   // ms between the header and each next element
    const glowers = [document.querySelector('.nav .logo'), document.querySelector('.hero-pill'), document.querySelector('.addons-title'), document.querySelector('.foot-tag')]
        .filter(Boolean);
    const pulse = () => {
        const length = nextIn();
        glowers.forEach((el, i) => {
            setTimeout(() => el.classList.add('neon-on'), i * FOLLOW_DELAY);
            setTimeout(() => el.classList.remove('neon-on'), i * FOLLOW_DELAY + length);
        });
        setTimeout(pulse, length * 2);
    };
    setTimeout(pulse, nextIn());
}

// ---------- What I Draw: category galleries ----------
// Clicking a card with data-gallery="name" opens the pictures listed in
// <template id="gallery-name"> as a row you scroll sideways (wheel, trackpad,
// drag, swipe or the round buttons). Clicking a picture opens it in the zoom viewer.
const gallery = document.createElement('dialog');
gallery.className = 'gallery';
const chevron = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
gallery.innerHTML = `
    <div class="gallery-panel" tabindex="-1" autofocus>
        <div class="gallery-head">
            <h3></h3><span class="gallery-count"></span>
            <button class="gallery-close" type="button" aria-label="Close gallery">×</button>
        </div>
        <div class="gallery-track"></div>
        <div class="gallery-nav">
            <button class="gallery-btn" type="button" data-dir="-1" aria-label="Previous pictures">${chevron('M15 18l-6-6 6-6')}</button>
            <p class="gallery-hint">scroll sideways · click a piece to see it bigger</p>
            <button class="gallery-btn" type="button" data-dir="1" aria-label="Next pictures">${chevron('M9 6l6 6-6 6')}</button>
        </div>
    </div>`;
document.body.appendChild(gallery);
const track = gallery.querySelector('.gallery-track');
const galleryHint = gallery.querySelector('.gallery-hint');
const setGalleryHint = fits => {
    galleryHint.textContent = isTouch
        ? (fits ? 'tap a piece to see it bigger' : 'swipe sideways · tap a piece to see it bigger')
        : (fits ? 'click a piece to see it bigger' : 'scroll sideways · click a piece to see it bigger');
};

const updateGalleryButtons = () => {
    const max = track.scrollWidth - track.clientWidth - 2;
    gallery.querySelector('[data-dir="-1"]').disabled = track.scrollLeft <= 2;
    gallery.querySelector('[data-dir="1"]').disabled = track.scrollLeft >= max;
    gallery.classList.toggle('fits', max <= 0);   // nothing to scroll → hide the buttons
    setGalleryHint(max <= 0);
    if (isTouch) {                                // phones: the picture in the middle gets focus
        const mid = track.getBoundingClientRect().left + track.clientWidth / 2;
        let best = null, bestDist = Infinity;
        track.querySelectorAll('.gallery-item').forEach(it => {
            const r = it.getBoundingClientRect();
            const d = Math.abs(r.left + r.width / 2 - mid);
            if (d < bestDist) { bestDist = d; best = it; }
        });
        track.querySelectorAll('.gallery-item').forEach(it => it.classList.toggle('in-focus', it === best));
    }
};

const openGallery = card => {
    const tpl = document.getElementById('gallery-' + card.dataset.gallery);
    if (!tpl) return;
    const imgs = [...tpl.content.querySelectorAll('img')];
    gallery.querySelector('h3').textContent = card.querySelector('h3').textContent;
    gallery.querySelector('.gallery-count').textContent = `${imgs.length} piece${imgs.length === 1 ? '' : 's'}`;
    track.innerHTML = '';
    imgs.forEach(src => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'gallery-item';
        item.setAttribute('aria-label', 'View bigger: ' + src.alt);
        const img = src.cloneNode();
        img.loading = 'lazy';
        img.draggable = false;
        item.appendChild(img);
        item.addEventListener('click', () => { if (!dragMoved) openLightbox(img.currentSrc || img.src, img.alt); });
        track.appendChild(item);
    });
    track.scrollLeft = 0;
    gallery.showModal();
    updateGalleryButtons();
    requestAnimationFrame(updateGalleryButtons);   // once more after layout settles
};

document.querySelectorAll('[data-gallery]').forEach(card => {
    const tpl = document.getElementById('gallery-' + card.dataset.gallery);
    const n = tpl ? tpl.content.querySelectorAll('img').length : 0;
    const chip = card.querySelector('.gallery-chip');
    if (chip) chip.textContent = `view gallery · ${n}`;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', `Open the ${card.querySelector('h3').textContent} gallery`);
    card.addEventListener('click', () => openGallery(card));
    card.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openGallery(card); }
    });
});

gallery.querySelectorAll('.gallery-btn').forEach(btn => btn.addEventListener('click', () => {
    track.scrollBy({ left: Number(btn.dataset.dir) * track.clientWidth * 0.8, behavior: 'smooth' });
}));
track.addEventListener('scroll', updateGalleryButtons, { passive: true });
gallery.querySelector('.gallery-close').addEventListener('click', () => gallery.close());
gallery.addEventListener('click', e => { if (e.target === gallery) gallery.close(); }); // click outside the panel

// a normal (vertical) mouse wheel scrolls the row sideways
track.addEventListener('wheel', e => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); track.scrollLeft += e.deltaY; }
}, { passive: false });

// drag the row with the mouse (touch screens swipe natively)
let dragStartX = 0, dragStartScroll = 0, dragging = false, dragMoved = false;
track.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse') return;
    dragging = true; dragMoved = false;
    dragStartX = e.clientX; dragStartScroll = track.scrollLeft;
});
addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - dragStartX;
    if (!dragMoved && Math.abs(dx) > 5) { dragMoved = true; track.classList.add('dragging'); }
    if (dragMoved) track.scrollLeft = dragStartScroll - dx;
});
addEventListener('pointerup', () => {
    if (!dragging) return;
    dragging = false;
    track.classList.remove('dragging');
    setTimeout(() => { dragMoved = false; }, 0); // let the click after a drag be ignored first
});
