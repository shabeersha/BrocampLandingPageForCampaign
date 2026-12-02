const copyrightYear = document.getElementById('copyrightYear');
if (copyrightYear) copyrightYear.textContent = ` ${new Date().getFullYear()}`;

const backgroundOptions = document.querySelectorAll('.bg-option');
const placementTotal = Number(document.getElementById('placement-total').value);
const placementResult = document.getElementById('placement-result');
const statsNumber = document.getElementById('stats-number');
const statsTotal = document.getElementById('stats-total');
const statsLabel = document.getElementById('stats-label');
const placementFormat = new Intl.NumberFormat('en-IN');
statsTotal.textContent = placementFormat.format(placementTotal);

backgroundOptions.forEach(option => {
    option.addEventListener('click', () => {
        backgroundOptions.forEach(button => {
            button.setAttribute('aria-pressed', String(button === option));
        });
        // The published percentages are rounded, so the counts are approximate.
        const count = Math.round(placementTotal * Number(option.dataset.share) / 100);
        statsNumber.textContent = placementFormat.format(count);
        statsLabel.textContent = option.id === 'btn-it'
            ? 'Brocamp students placed from an IT background'
            : 'Brocamp students placed from a non\u2011IT background';
        placementResult.hidden = false;
    });
});

const leadDialog = document.getElementById('leadDialog');
if (typeof leadDialog?.showModal === 'function') {
    document.querySelectorAll('[data-enquiry-trigger]').forEach(link => {
        link.setAttribute('aria-haspopup', 'dialog');
        link.addEventListener('click', event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            leadDialog.showModal();
        });
    });
    leadDialog.querySelector('.close-btn-new').addEventListener('click', () => leadDialog.close());
    leadDialog.addEventListener('click', event => {
        if (event.target === leadDialog) leadDialog.close();
    });
}

document.querySelector('.overview-video').addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const overviewVideo = event.currentTarget;
    const videoId = new URL(overviewVideo.href).searchParams.get('v');
    const player = document.createElement('iframe');
    player.className = 'youtube-frame';
    player.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`;
    player.title = 'What is Brocamp?';
    player.allow = 'autoplay; encrypted-media; picture-in-picture';
    player.allowFullscreen = true;
    player.referrerPolicy = 'strict-origin-when-cross-origin';
    const wrapper = overviewVideo.parentElement;
    wrapper.replaceChildren(player);
    const link = document.createElement('a');
    link.href = overviewVideo.href;
    link.className = 'overview-video-link';
    link.textContent = 'Watch on YouTube';
    link.target = '_blank';
    link.rel = 'noopener';
    wrapper.after(link);
    link.focus({ preventScroll: true });
});

// Lead capture for the inline and popup forms
const campaignParams = new URLSearchParams(window.location.search);
const tracking = Object.fromEntries([...campaignParams].filter(([key, value]) =>
    ['ref', 'utm_source', 'utm_medium', 'utm_campaign', 'fbclid'].includes(key) && value.trim()
));

document.querySelectorAll('#leadForm, #popupForm').forEach(form => {
    const phoneInput = form.elements.namedItem('phone');
    const submitButton = form.querySelector('[type="submit"]');
    const feedback = form.querySelector('.form-feedback');
    const phonePlugin = typeof window.intlTelInput === 'function' ? window.intlTelInput(phoneInput, {
        initialCountry: 'in',
        separateDialCode: true,
        utilsScript: 'https://cdn.jsdelivr.net/npm/intl-tel-input@18.2.1/build/js/utils.js',
        preferredCountries: ['in', 'ae', 'us', 'gb'],
        autoPlaceholder: 'off'
    }) : null;

    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (submitButton.disabled) return;

        feedback.textContent = '';
        feedback.classList.remove('is-error');
        const countryCode = phonePlugin?.getSelectedCountryData().dialCode || '91';
        const digits = phoneInput.value.replace(/[^\d+]/g, '');
        const phone = window.intlTelInputUtils && phonePlugin
            ? phonePlugin.getNumber()
            : (digits.startsWith('+') ? digits : `+${countryCode}${digits}`);

        if (!/^\+[1-9]\d{7,14}$/.test(phone) || (window.intlTelInputUtils && phonePlugin && !phonePlugin.isValidNumber())) {
            feedback.classList.add('is-error');
            feedback.textContent = 'Please enter a valid phone number.';
            phoneInput.focus();
            return;
        }

        const fields = Object.fromEntries(new FormData(form));
        submitButton.disabled = true;
        feedback.textContent = 'Sending your enquiry…';

        try {
            const response = await fetch(form.action, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...fields, phone, country_code: countryCode, tracking })
            });
            const result = await response.json();
            if (!response.ok || result.ok !== true) throw new Error('Enquiry submission failed');
        } catch {
            feedback.classList.add('is-error');
            feedback.textContent = 'We couldn’t send your enquiry. Please try again.';
            return;
        } finally {
            submitButton.disabled = false;
        }

        form.reset();
        feedback.textContent = 'Thank you. Our career team will contact you shortly.';
        if (typeof window.fbq === 'function') window.fbq('track', 'Lead');
    });
});

const programs = document.getElementById('programList');
document.querySelectorAll('.carousel-nav .nav-btn').forEach(button => {
    button.addEventListener('click', () => {
        const direction = button.classList.contains('next') ? 1 : -1;
        const gap = parseFloat(getComputedStyle(programs).columnGap);
        programs.scrollBy({ left: direction * (programs.firstElementChild.offsetWidth + gap) });
    });
});

const storyVideos = document.querySelectorAll('.story-thumb-video');
const videoObserver = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
    entries.forEach(entry => {
        if (!entry.isIntersecting) entry.target.pause();
    });
}, { threshold: 0.25 }) : null;

storyVideos.forEach(video => {
    const playButton = video.parentElement.querySelector('.play-button-small');
    playButton.addEventListener('click', async () => {
        storyVideos.forEach(other => {
            if (other !== video && !other.paused) other.pause();
        });
        try {
            video.controls = true;
            await video.play();
            if (document.activeElement === playButton) video.focus({ preventScroll: true });
            playButton.hidden = true;
        } catch {
            video.controls = false;
            playButton.hidden = false;
        }
    });
    videoObserver?.observe(video);
});

if (typeof IntersectionObserver === 'function' && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    const storiesObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('stories-entrance');
            storiesObserver.unobserve(entry.target);
        });
    }, { threshold: 0.15 });

    document.querySelectorAll('[data-stories-reveal]').forEach(element => storiesObserver.observe(element));
}
