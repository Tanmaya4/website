const navbar = document.getElementById('navbar');
const smoothWrap = document.getElementById('smoothWrap');
const introWrap = document.querySelector('.intro-video-wrap');
const introWords = Array.from(document.querySelectorAll('.hword'));
const spacer = document.querySelector('.intro-spacer');

/* ===== Scroll model =====
   Native scroll + soft settle, with a 1.15× travel multiplier (remapped, so the
   wheel is never hijacked). On top: an intro where the video eases to the centre
   while big words slide in from the left and settle around it. */
const EASE = 0.18;            // higher = closer to native; lower = longer settle
const SCROLL_MULT = 1.15;     // content travels this much per unit of scroll
const VID_CENTER = 0.3;       // how much the video shrinks toward centre (0.3 → 70%)
const WORD_SLIDE = 260;       // px the words travel in from the left
let currentY = window.scrollY || 0;
let maxDisplay = 0;           // furthest the content can be moved up

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (v) => v * v * (3 - 2 * v); // smoothstep ease-in-out

// Map the scrollbar range onto the (longer) travel distance.
const setBodyHeight = () => {
  if (!smoothWrap) return;
  const content = smoothWrap.offsetHeight;
  maxDisplay = Math.max(0, content - window.innerHeight);
  document.body.style.height = maxDisplay / SCROLL_MULT + window.innerHeight + 'px';
};

// Navbar appears with the real content; sound button fades as the video turns away
const updateChrome = (y, p) => {
  const vh = window.innerHeight;
  const spacerH = spacer ? spacer.offsetHeight : vh * 2;
  const navPast = y > spacerH - vh * 0.6;
  navbar.classList.toggle('hidden', !navPast);
  navbar.classList.toggle('scrolled', navPast);
  if (soundBtn) soundBtn.classList.toggle('gone', navPast); // hide once sections cover the video
};

const raf = () => {
  // remap: every px of scroll moves the content SCROLL_MULT px
  const targetY = Math.min(window.scrollY * SCROLL_MULT, maxDisplay);
  currentY += (targetY - currentY) * EASE;
  if (Math.abs(targetY - currentY) < 0.1) currentY = targetY; // snap when settled
  if (smoothWrap) {
    smoothWrap.style.transform = `translate3d(0, ${-currentY}px, 0)`;
  }

  // Intro progress over ~1.3 screens of scroll
  const introDur = window.innerHeight * 1.3;
  const p = smooth(clamp01(currentY / introDur));

  // Video eases from full-screen to a centred rectangle
  if (introWrap) {
    introWrap.style.transform = `scale(${1 - VID_CENTER * p})`;
  }

  // Big words slide in from the left and settle around the video, staggered
  for (let i = 0; i < introWords.length; i++) {
    const w = introWords[i];
    const start = 0.12 + i * 0.14;
    const lp = smooth(clamp01((p - start) / 0.42));
    const slide = -(1 - lp) * WORD_SLIDE;
    const baseX = w.dataset.basex || '0';
    w.style.opacity = String(lp);
    w.style.transform = `translateX(calc(${baseX} + ${slide}px))`;
  }

  updateChrome(currentY, p);
  requestAnimationFrame(raf);
};

setBodyHeight();
requestAnimationFrame(raf);
window.addEventListener('resize', setBodyHeight, { passive: true });
window.addEventListener('load', setBodyHeight);
// Recalculate once the video reports its real height
const heroVid = document.getElementById('heroVideo');
if (heroVid) heroVid.addEventListener('loadedmetadata', setBodyHeight);

// Mobile menu toggle
const navToggle = document.getElementById('navToggle');
const navLinks = document.querySelector('.nav-links');
navToggle.addEventListener('click', () => navLinks.classList.toggle('open'));
navLinks.querySelectorAll('a').forEach((a) =>
  a.addEventListener('click', () => navLinks.classList.remove('open'))
);

// Typing effect helper for editorial section
const startTypingEffect = (element) => {
  if (!element) return;
  const text = element.getAttribute('data-text') || element.textContent.trim();
  element.setAttribute('data-text', text);
  element.textContent = '';
  element.style.opacity = '1';
  let i = 0;
  
  const type = () => {
    if (i < text.length) {
      element.textContent += text.charAt(i);
      i++;
      setTimeout(type, 30); // 30ms typing interval
    }
  };
  type();
};

// Reveal-on-scroll
const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        
        // Trigger typing effect if this is the principles section
        if (entry.target.classList.contains('principles-section')) {
          const desc = entry.target.querySelector('.hero-display-lable-wrap');
          startTypingEffect(desc);
        }
        
        observer.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.15 }
);
document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));

// Preloader Loader Handle
window.addEventListener('load', () => {
  const preloader = document.getElementById('preloader');
  const playVideo = () => {
    const heroVid = document.getElementById('heroVideo');
    if (heroVid) {
      heroVid.play().catch(() => {});
    }
  };
  
  if (preloader) {
    setTimeout(() => {
      preloader.classList.add('loaded');
      document.querySelectorAll('.hero .reveal').forEach((el) => el.classList.add('in'));
      setBodyHeight();
      playVideo();
    }, 1200); // 1.2s delay for visual premium feel
  } else {
    document.querySelectorAll('.hero .reveal').forEach((el) => el.classList.add('in'));
    playVideo();
  }
});

// Hero video audio — ON from the start. Browsers block autoplay-with-sound until
// the user interacts, so we try unmuted immediately and, if blocked, unmute on
// the very first interaction. The button still toggles sound on/off.
const heroVideo = document.getElementById('heroVideo');
const soundBtn = document.getElementById('soundBtn');

if (heroVideo && soundBtn) {
  let soundOn = false; // Muted by default to allow autoplay
  heroVideo.muted = true;
  heroVideo.volume = 0;

  // Autoplay immediately (muted, which is allowed by all browsers)
  const playMuted = () => {
    heroVideo.muted = true;
    heroVideo.volume = 0;
    heroVideo.play().catch(() => {});
  };

  if (heroVideo.readyState >= 2) {
    playMuted();
  } else {
    heroVideo.addEventListener('canplay', playMuted, { once: true });
  }

  const reflect = () => {
    soundBtn.classList.toggle('on', soundOn);
    soundBtn.setAttribute('aria-pressed', String(soundOn));
  };

  const fadeInAudio = () => {
    heroVideo.muted = false;
    let vol = heroVideo.volume;
    const interval = setInterval(() => {
      if (vol < 1 && soundOn) {
        vol += 0.05;
        if (vol > 1) vol = 1;
        heroVideo.volume = vol;
      } else {
        clearInterval(interval);
      }
    }, 30); // 30ms intervals for a smoother fade
  };

  const fadeOutAudio = () => {
    let vol = heroVideo.volume;
    const interval = setInterval(() => {
      if (vol > 0 && !soundOn) {
        vol -= 0.05;
        if (vol < 0) vol = 0;
        heroVideo.volume = vol;
      } else {
        if (!soundOn) {
          heroVideo.muted = true;
          heroVideo.volume = 0;
        }
        clearInterval(interval);
      }
    }, 30);
  };

  // Only use events that qualify as user activation for autoplay/unmute:
  // pointerdown (click/touch), keydown, touchstart
  const interactionEvents = ['pointerdown', 'keydown', 'touchstart'];
  
  const enableSoundOnInteraction = (e) => {
    // If the interaction was directly on the sound button, let the button's click handler manage it
    if (e && e.target && soundBtn.contains(e.target)) {
      return;
    }
    soundOn = true;
    heroVideo.play().catch(() => {}); // Ensure it is playing
    fadeInAudio();
    reflect();
    // Remove interaction listeners once sound has been enabled
    interactionEvents.forEach((ev) => window.removeEventListener(ev, enableSoundOnInteraction));
  };

  // Add listeners for first interaction to enable sound
  interactionEvents.forEach((ev) =>
    window.addEventListener(ev, enableSoundOnInteraction, { passive: true })
  );

  // Manual toggle button
  soundBtn.addEventListener('click', (e) => {
    e.stopPropagation(); // Prevent triggering window interaction event if it hasn't fired yet
    interactionEvents.forEach((ev) => window.removeEventListener(ev, enableSoundOnInteraction));

    soundOn = !soundOn;
    if (soundOn) {
      heroVideo.play().catch(() => {});
      fadeInAudio();
    } else {
      fadeOutAudio();
    }
    reflect();
  });
}

// Menu words are decorative for now — don't jump the page on click
introWords.forEach((w) => w.addEventListener('click', (e) => e.preventDefault()));

// Signup form (demo only — present only if the experience section exists)
const form = document.getElementById('signupForm');
const note = document.getElementById('formNote');
if (form && note) {
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    note.textContent = 'Thank you — welcome to the circle. ✦';
    form.reset();
  });
}
