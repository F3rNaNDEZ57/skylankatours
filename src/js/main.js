// Sky Lanka Tours - page behaviour.
// Business details (WhatsApp number, phones, email...) come from window.SITE,
// which the page template fills in from the CMS content.
(function () {
    'use strict';

    const SITE = window.SITE || {};
    const byId = (id) => document.getElementById(id);
    const waLink = (message) => `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(message)}`;

    // Set default date picker to today + first estimate
    document.addEventListener('DOMContentLoaded', () => {
        const today = new Date().toISOString().split('T')[0];
        const dateInput = byId('pickupDate');
        if (dateInput) {
            dateInput.value = today;
            dateInput.min = today;
        }
        updateEstimate();
    });

    // Mobile Menu Toggle
    const mobileBtn = byId('mobile-menu-btn');
    const mobileMenu = byId('mobile-menu');
    if (mobileBtn && mobileMenu) {
        mobileBtn.addEventListener('click', () => {
            mobileMenu.classList.toggle('hidden');
        });
    }

    // Toast Helper Function
    function showToast(message) {
        const toast = byId('toastModal');
        const text = byId('toastText');
        if (!toast || !text) return;
        text.textContent = message;
        toast.classList.remove('hidden');
        setTimeout(() => {
            toast.classList.add('hidden');
        }, 3800);
    }
    window.showToast = showToast;

    // Booking Widget Service Tab Switcher
    function setServiceType(type) {
        const hidden = byId('serviceType');
        if (hidden) hidden.value = type;
        const tabs = {
            'Cab / Drop': byId('tab-cab'),
            'Round Tour': byId('tab-tour'),
            'Airport Transfer': byId('tab-airport')
        };
        Object.keys(tabs).forEach(key => {
            if (!tabs[key]) return;
            if (key === type) {
                tabs[key].className = 'service-tab bg-brand-navy text-white py-2.5 rounded-lg shadow transition';
            } else {
                tabs[key].className = 'service-tab text-slate-600 hover:text-slate-900 py-2.5 rounded-lg transition';
            }
        });
    }

    // Filter Fleet Cards
    function filterFleet(category, clickedButton) {
        const cards = document.querySelectorAll('.fleet-card');
        const buttons = document.querySelectorAll('.fleet-filter-btn');

        buttons.forEach(btn => {
            btn.classList.remove('bg-brand-navy', 'text-white');
            btn.classList.add('bg-slate-100', 'text-slate-700');
        });
        clickedButton.classList.remove('bg-slate-100', 'text-slate-700');
        clickedButton.classList.add('bg-brand-navy', 'text-white');

        cards.forEach(card => {
            if (category === 'all' || card.getAttribute('data-category') === category) {
                card.classList.remove('hidden');
            } else {
                card.classList.add('hidden');
            }
        });
    }

    // Pre-select Vehicle in Hero Booking Form
    function selectVehicleForBooking(vehicleName) {
        const select = byId('vehicleSelect');
        if (select) {
            select.value = vehicleName;
        }
        const widget = byId('booking-widget');
        if (widget) widget.scrollIntoView({ behavior: 'smooth' });
        showToast(`Selected: ${vehicleName}. Complete your trip details above!`);
    }

    // Inquire Tour Package -> WhatsApp
    function inquireTour(tourName) {
        const msg = `Hello Sky Lanka Tours! I would like to get a quote and itinerary for the *${tourName}*.`;
        window.open(waLink(msg), '_blank');
    }

    // Interactive Fare Estimator Logic
    function setPresetRoute(routeName, km) {
        byId('calcRouteLabel').textContent = routeName;
        byId('calcDistance').value = km;
        updateEstimate();
    }

    function updateEstimate() {
        const vehicle = byId('calcVehicle');
        const distance = byId('calcDistance');
        if (!vehicle || !distance) return;
        const ratePerKm = parseInt(vehicle.value, 10) || 0;
        const km = parseInt(distance.value, 10);
        byId('distanceDisplay').textContent = `${km} km`;
        const total = ratePerKm * km;
        byId('estimatedPrice').textContent = `${SITE.currency || 'Rs.'} ${total.toLocaleString()}`;
    }

    function sendEstimateToWhatsApp() {
        const route = byId('calcRouteLabel').textContent;
        const vehicleSelect = byId('calcVehicle');
        const vehicleText = vehicleSelect.options[vehicleSelect.selectedIndex].text;
        const km = byId('calcDistance').value;
        const est = byId('estimatedPrice').textContent;

        const msg = `Hello Rasika (Sky Lanka Tours), I used your website estimator:\n` +
                    `• *Route:* ${route} (~${km} km)\n` +
                    `• *Vehicle:* ${vehicleText}\n` +
                    `• *Estimated Guide Rate:* ${est}\n` +
                    `Could you please confirm the exact rate for my date?`;
        window.open(waLink(msg), '_blank');
    }

    // Copy Business Card Contact Details to Clipboard
    function copyContactInfo() {
        const phones = (SITE.phones || []).map(p => p.number).join(' / ');
        const details = `${SITE.businessName} (Reg: ${SITE.registrationNo})\nProprietor: Rasika Withanage\nPhone: ${phones}\nWhatsApp: ${SITE.whatsappDisplay}\nEmail: ${SITE.email}\nAddress: ${SITE.address}`;
        const tempInput = document.createElement('textarea');
        tempInput.value = details;
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand('copy');
        document.body.removeChild(tempInput);
        showToast('Copied Sky Lanka Tours contact details to clipboard!');
    }

    function sendViaEmail() {
        const name = byId('inqName').value || 'Valued Customer';
        const phone = byId('inqPhone').value || 'Not provided';
        const vehicle = byId('inqVehicle').value;
        const dates = byId('inqDates').value || 'Flexible';
        const details = byId('inqMessage').value || 'Please contact me regarding a booking.';

        const subject = encodeURIComponent(`Booking Inquiry from ${name} - Sky Lanka Tours`);
        const body = encodeURIComponent(
            `Hello Rasika Withanage,\n\nI would like to inquire about a vehicle booking:\n\n` +
            `Name: ${name}\nPhone: ${phone}\nPreferred Vehicle: ${vehicle}\nTravel Dates: ${dates}\n\nTrip Details:\n${details}\n\nThank you!`
        );
        window.location.href = `mailto:${SITE.email}?subject=${subject}&body=${body}`;
        showToast('Opening your email client...');
    }

    // Hero Quick Booking Form -> WhatsApp
    const quickForm = byId('quickBookingForm');
    if (quickForm) {
        quickForm.addEventListener('submit', function (e) {
            e.preventDefault();
            const service = byId('serviceType').value;
            const pickup = byId('pickupLocation').value;
            const dropoff = byId('dropoffLocation').value;
            const date = byId('pickupDate').value;
            const vehicle = byId('vehicleSelect').value;
            const name = byId('customerName').value;
            const phone = byId('customerPhone').value;

            const message = `*${SITE.businessName} - BOOKING REQUEST*\n` +
                            `----------------------------------\n` +
                            `*Service:* ${service}\n` +
                            `*Vehicle:* ${vehicle}\n` +
                            `*Pickup:* ${pickup}\n` +
                            `*Destination:* ${dropoff}\n` +
                            `*Date:* ${date}\n` +
                            `*Customer:* ${name} (${phone})\n` +
                            `----------------------------------\n` +
                            `Please let me know the availability and rate.`;

            window.open(waLink(message), '_blank');
            showToast('Opening WhatsApp to send your booking inquiry...');
        });
    }

    // Bottom Contact Inquiry Form -> WhatsApp & Email
    const inquiryForm = byId('contactInquiryForm');
    if (inquiryForm) {
        inquiryForm.addEventListener('submit', function (e) {
            e.preventDefault();
            const name = byId('inqName').value;
            const phone = byId('inqPhone').value;
            const vehicle = byId('inqVehicle').value;
            const dates = byId('inqDates').value || 'Flexible';
            const details = byId('inqMessage').value;

            const text = `*New Website Inquiry - Sky Lanka Tours*\n` +
                         `*Name:* ${name}\n` +
                         `*Phone:* ${phone}\n` +
                         `*Vehicle:* ${vehicle}\n` +
                         `*Dates:* ${dates}\n` +
                         `*Details:* ${details}`;
            window.open(waLink(text), '_blank');
            showToast('Opening WhatsApp...');
        });
    }

    // Button clicks (the buttons are generated from the CMS content, so one listener handles them all)
    document.addEventListener('click', (e) => {
        const target = e.target instanceof Element ? e.target : null;
        if (!target) return;

        const tab = target.closest('[data-service-type]');
        if (tab) return setServiceType(tab.getAttribute('data-service-type'));

        const filterBtn = target.closest('.fleet-filter-btn');
        if (filterBtn) return filterFleet(filterBtn.getAttribute('data-filter'), filterBtn);

        const bookBtn = target.closest('.fleet-book-btn');
        if (bookBtn) return selectVehicleForBooking(bookBtn.getAttribute('data-vehicle'));

        const tourBtn = target.closest('.tour-inquire-btn');
        if (tourBtn) return inquireTour(tourBtn.getAttribute('data-tour'));

        const preset = target.closest('.route-preset');
        if (preset) return setPresetRoute(preset.getAttribute('data-route'), preset.getAttribute('data-km'));

        if (target.closest('#sendEstimateBtn')) return sendEstimateToWhatsApp();
        if (target.closest('#copyContactBtn')) return copyContactInfo();
        if (target.closest('#sendEmailBtn')) return sendViaEmail();
    });

    // Estimator inputs
    const calcVehicle = byId('calcVehicle');
    const calcDistance = byId('calcDistance');
    if (calcVehicle) calcVehicle.addEventListener('change', updateEstimate);
    if (calcDistance) calcDistance.addEventListener('input', updateEstimate);
})();
