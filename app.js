const repo = 'Musafir02/arcmusic-app';
const versionBadge = document.getElementById('version-badge');
const downloadArm64 = document.getElementById('download-arm64');
const downloadArm7 = document.getElementById('download-arm7');

async function fetchLatestRelease() {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
        const response = await fetch(
            'https://api.github.com/repos/' + repo + '/releases/latest',
            { signal: controller.signal },
        );
        if (!response.ok) return;
        const data = await response.json();
        if (typeof data.tag_name !== 'string' || !data.tag_name.trim()) return;
        versionBadge.textContent = 'Latest: ' + data.tag_name;
        const version = data.tag_name.trim().replace(/^v/, '');
        const assets = Array.isArray(data.assets) ? data.assets : [];
        for (const [abi, link] of [['arm64-v8a', downloadArm64], ['armeabi-v7a', downloadArm7]]) {
            const asset = assets.find(item =>
                typeof item?.name === 'string' &&
                item.name === `arcmusic-${version}-${abi}.apk` &&
                typeof item.browser_download_url === 'string' &&
                item.browser_download_url.startsWith('https://github.com/' + repo + '/releases/download/') &&
                item.browser_download_url.split('/').pop().replace(/%2b/gi, '+') === item.name,
            );
            if (asset) link.href = asset.browser_download_url;
        }
    } catch {
        return;
    } finally {
        clearTimeout(timeout);
    }
}

fetchLatestRelease();

const header = document.getElementById('site-header');
const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 20);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

const revealItems = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12 });
    revealItems.forEach((item) => observer.observe(item));
} else {
    revealItems.forEach((item) => item.classList.add('visible'));
}

const slides = Array.from(document.querySelectorAll('.carousel-slide'));
const prevBtn = document.getElementById('carousel-prev');
const nextBtn = document.getElementById('carousel-next');
const dotsContainer = document.getElementById('carousel-dots');
const wrapper = document.getElementById('carousel-wrapper');
const progressBar = document.getElementById('carousel-progress-bar');
const carousel = document.getElementById('showcase');
const rotation = document.getElementById('carousel-rotation');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const AUTO_DELAY = 4000;
let rotationEnabled = !reducedMotion.matches;
let hovered = false;
let focused = false;

let activeIndex = 0;
let autoSlideInterval = null;
let touchStartX = 0;
let touchEndX = 0;

function createDots() {
    dotsContainer.innerHTML = '';
    slides.forEach((_, index) => {
        const dot = document.createElement('button');
        dot.classList.add('carousel-dot');
        dot.type = 'button';
        dot.setAttribute('aria-label', `Go to screenshot ${index + 1}`);
        if (index === activeIndex) dot.classList.add('active');
        dot.addEventListener('click', () => goToSlide(index));
        dotsContainer.appendChild(dot);
    });
}

function restartProgress() {
    if (!progressBar) return;
    progressBar.style.transition = 'none';
    progressBar.style.width = '0%';
    void progressBar.offsetWidth;
    progressBar.style.transition = `width ${AUTO_DELAY}ms linear`;
    progressBar.style.width = '100%';
}

function updateCarousel() {
    const total = slides.length;
    slides.forEach((slide, i) => {
        let diff = i - activeIndex;
        if (diff < -total / 2) diff += total;
        if (diff > total / 2) diff -= total;

        slide.className = 'carousel-slide';
        if (diff === 0) slide.classList.add('active');
        else if (diff === 1) slide.classList.add('next-1');
        else if (diff === -1) slide.classList.add('prev-1');
        else if (diff === 2) slide.classList.add('next-2');
        else if (diff === -2) slide.classList.add('prev-2');
        else if (diff > 2) slide.classList.add('hidden-right');
        else slide.classList.add('hidden-left');
    });

    dotsContainer.querySelectorAll('.carousel-dot').forEach((dot, i) => {
        dot.classList.toggle('active', i === activeIndex);
        dot.setAttribute('aria-current', i === activeIndex ? 'true' : 'false');
    });
}

function goToSlide(index) {
    activeIndex = (index + slides.length) % slides.length;
    updateCarousel();
    resetAutoSlide();
}

function nextSlide() { goToSlide(activeIndex + 1); }
function prevSlide() { goToSlide(activeIndex - 1); }

function resetAutoSlide() {
    clearInterval(autoSlideInterval);
    rotation.textContent = rotationEnabled ? 'Pause slideshow' : 'Play slideshow';
    if (!rotationEnabled || hovered || focused || document.hidden) {
        progressBar.style.transition = 'none';
        progressBar.style.width = '0%';
        return;
    }
    restartProgress();
    autoSlideInterval = setInterval(nextSlide, AUTO_DELAY);
}

rotation.addEventListener('click', () => {
    rotationEnabled = !rotationEnabled;
    resetAutoSlide();
});
reducedMotion.addEventListener('change', event => {
    if (event.matches) rotationEnabled = false;
    resetAutoSlide();
});
document.addEventListener('visibilitychange', resetAutoSlide);

prevBtn.addEventListener('click', prevSlide);
nextBtn.addEventListener('click', nextSlide);

slides.forEach((slide, index) => {
    slide.addEventListener('click', () => {
        if (index !== activeIndex) goToSlide(index);
    });
});

carousel.addEventListener('mouseenter', () => {
    hovered = true;
    resetAutoSlide();
});
carousel.addEventListener('mouseleave', () => {
    hovered = false;
    resetAutoSlide();
});
carousel.addEventListener('focusin', () => {
    focused = true;
    resetAutoSlide();
});
carousel.addEventListener('focusout', event => {
    focused = carousel.contains(event.relatedTarget);
    resetAutoSlide();
});

wrapper.addEventListener('touchstart', (e) => {
    touchStartX = e.changedTouches[0].screenX;
}, { passive: true });

wrapper.addEventListener('touchend', (e) => {
    touchEndX = e.changedTouches[0].screenX;
    const delta = touchEndX - touchStartX;
    if (Math.abs(delta) > 50) {
        if (delta < 0) nextSlide();
        else prevSlide();
    }
}, { passive: true });

carousel.addEventListener('keydown', event => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    if (event.key === 'ArrowRight') nextSlide();
    else prevSlide();
});

carousel.classList.add('carousel-ready');
createDots();
updateCarousel();
resetAutoSlide();
