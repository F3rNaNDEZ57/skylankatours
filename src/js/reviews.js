// Sky Lanka Tours - reviews section behaviour:
//  1. "Read more" toggle on long reviews
//  2. YouTube lite embeds (a thumbnail that becomes a player when tapped)
//  3. The "Leave a Review" form
(function () {
    'use strict';

    const SITE = window.SITE || {};
    const byId = (id) => document.getElementById(id);

    // ---- 1. Read more / Show less ----------------------------------------
    function updateReadMore() {
        document.querySelectorAll('.review-card').forEach((card) => {
            const text = card.querySelector('.review-text');
            const btn = card.querySelector('.review-more');
            if (!text || !btn) return;
            const clamped = text.classList.contains('line-clamp-6');
            if (clamped) {
                // Only show the button when the text is really cut off.
                btn.classList.toggle('hidden', text.scrollHeight <= text.clientHeight + 1);
            }
        });
    }

    document.addEventListener('click', (e) => {
        const target = e.target instanceof Element ? e.target : null;
        if (!target) return;

        const more = target.closest('.review-more');
        if (more) {
            const text = more.closest('.review-card').querySelector('.review-text');
            const expanded = text.classList.toggle('line-clamp-6') === false;
            more.textContent = expanded ? 'Show less' : 'Read more';
            more.setAttribute('aria-expanded', expanded ? 'true' : 'false');
            return;
        }

        // ---- 2. YouTube lite embed ----------------------------------------
        const play = target.closest('.yt-lite-play');
        if (play) {
            const box = play.closest('.yt-lite');
            const id = box.getAttribute('data-yt-id');
            if (!/^[A-Za-z0-9_-]{11}$/.test(id || '')) return;
            const iframe = document.createElement('iframe');
            iframe.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1`;
            iframe.title = play.getAttribute('aria-label') || 'Video review';
            iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
            iframe.allowFullscreen = true;
            iframe.className = 'absolute inset-0 w-full h-full border-0';
            box.replaceChildren(iframe);
        }
    });

    document.addEventListener('DOMContentLoaded', updateReadMore);
    window.addEventListener('load', updateReadMore);
    window.addEventListener('resize', updateReadMore);

    // ---- 3. Leave a review -------------------------------------------------
    const form = byId('reviewForm');
    if (!form) return;

    const fields = {
        name: byId('rvName'),
        country: byId('rvCountry'),
        text: byId('rvText'),
        consent: byId('rvConsent'),
        website: byId('rvWebsite')
    };
    const errorBox = byId('rvError');
    const submitBtn = byId('rvSubmit');
    const counter = byId('rvCount');
    const endpoint = String(SITE.reviewsEndpoint || '').replace(/\/+$/, '');
    const turnstileKey = SITE.turnstileSiteKey || '';

    // These rules match the review service. Keep them in step.
    const RULES = { nameMin: 2, nameMax: 60, countryMax: 40, textMin: 10, textMax: 1500 };
    const LINK_PATTERN = /(https?:\/\/|www\.)/i;

    function selectedRating() {
        const checked = form.querySelector('input[name="rating"]:checked');
        return checked ? parseInt(checked.value, 10) : 0;
    }

    function showError(message, field) {
        errorBox.textContent = message;
        errorBox.classList.remove('hidden');
        Object.values(fields).forEach((el) => el && el.removeAttribute('aria-invalid'));
        if (field) {
            field.setAttribute('aria-invalid', 'true');
            field.focus();
        }
    }

    function clearError() {
        errorBox.textContent = '';
        errorBox.classList.add('hidden');
        Object.values(fields).forEach((el) => el && el.removeAttribute('aria-invalid'));
    }

    // Returns { name, country, rating, text } when valid, otherwise shows a message and returns null.
    function validate() {
        const name = fields.name.value.trim();
        const country = fields.country.value.trim();
        const text = fields.text.value.trim();
        const rating = selectedRating();

        if (name.length < RULES.nameMin || name.length > RULES.nameMax) {
            showError(`Please enter your name (${RULES.nameMin}-${RULES.nameMax} characters).`, fields.name);
            return null;
        }
        if (country.length > RULES.countryMax) {
            showError(`Country must be ${RULES.countryMax} characters or fewer.`, fields.country);
            return null;
        }
        if (!(rating >= 1 && rating <= 5)) {
            showError('Please choose a star rating.', form.querySelector('input[name="rating"]'));
            return null;
        }
        if (text.length < RULES.textMin || text.length > RULES.textMax) {
            showError(`Please write your review (${RULES.textMin}-${RULES.textMax} characters).`, fields.text);
            return null;
        }
        if (LINK_PATTERN.test(text)) {
            showError('Please remove links from your review.', fields.text);
            return null;
        }
        if (!fields.consent.checked) {
            showError('Please tick the box to agree that your review may be shown on this website.', fields.consent);
            return null;
        }
        clearError();
        return { name, country, rating, text };
    }

    // Live character count
    function updateCount() {
        counter.textContent = String(fields.text.value.length);
    }
    fields.text.addEventListener('input', updateCount);
    updateCount();

    // Turnstile (only when the review service and a site key are both set)
    let turnstileWidgetId = null;
    function renderTurnstile() {
        const box = byId('rvTurnstile');
        if (!box || !window.turnstile) return;
        turnstileWidgetId = window.turnstile.render(box, { sitekey: turnstileKey });
    }
    if (endpoint && turnstileKey && byId('rvTurnstile')) {
        window.__skyTurnstileReady = renderTurnstile;
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=__skyTurnstileReady';
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
    }
    function resetTurnstile() {
        if (window.turnstile && turnstileWidgetId !== null) window.turnstile.reset(turnstileWidgetId);
    }
    function turnstileToken() {
        if (window.turnstile && turnstileWidgetId !== null) return window.turnstile.getResponse(turnstileWidgetId) || '';
        return '';
    }

    function showThanks() {
        const thanks = document.createElement('div');
        thanks.setAttribute('role', 'status');
        thanks.className = 'text-center py-6';
        const icon = document.createElement('div');
        icon.className = 'w-14 h-14 mx-auto rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center text-2xl mb-4';
        icon.innerHTML = '<i class="fa-solid fa-circle-check" aria-hidden="true"></i>';
        const message = document.createElement('p');
        message.className = 'font-display font-bold text-xl text-slate-900';
        message.textContent = 'Thank you! Your review will appear on the website after it has been checked.';
        thanks.append(icon, message);
        form.replaceWith(thanks);
    }

    function sendViaWhatsApp(data) {
        const stars = '★'.repeat(data.rating) + '☆'.repeat(5 - data.rating);
        const message = `*New Review - ${SITE.businessName}*\n` +
                        `*Rating:* ${stars} (${data.rating}/5)\n` +
                        `*Name:* ${data.name}\n` +
                        `*Country:* ${data.country || '-'}\n` +
                        `*Review:* ${data.text}`;
        window.open(`https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(message)}`, '_blank');
        if (typeof window.showToast === 'function') window.showToast('Opening WhatsApp to send your review...');
    }

    async function sendToService(data) {
        const token = turnstileKey ? turnstileToken() : '';
        if (turnstileKey && !token) {
            showError('Please complete the security check before sending.');
            return;
        }
        submitBtn.disabled = true;
        try {
            const response = await fetch(`${endpoint}/api/review`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: data.name,
                    country: data.country,
                    rating: data.rating,
                    text: data.text,
                    consent: fields.consent.checked,
                    website: fields.website.value,
                    turnstileToken: token
                })
            });
            let result = null;
            try { result = await response.json(); } catch (_) { /* not JSON */ }
            if (response.ok && result && result.ok) {
                showThanks();
                return;
            }
            showError((result && result.error) || 'Sorry, something went wrong. Please try again.');
            resetTurnstile();
        } catch (_) {
            showError('Sorry, we could not send your review. Please check your internet connection and try again.');
            resetTurnstile();
        }
        submitBtn.disabled = false;
    }

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const data = validate();
        if (!data) return;
        if (endpoint) {
            sendToService(data);
        } else {
            // Bots fill the hidden field. Real visitors never see it.
            if (fields.website.value) return;
            sendViaWhatsApp(data);
        }
    });
})();
