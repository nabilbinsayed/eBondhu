// ============================================================
// eBondhu — Daily Wellbeing Companion | Main Script
// ============================================================

// ---------- Daily Motivational Quotes ----------
const quotes = [
  { text: "The only way to do great work is to love what you do.", author: "Steve Jobs" },
  { text: "In the middle of difficulty lies opportunity.", author: "Albert Einstein" },
  { text: "You don't have to control your thoughts. You just have to stop letting them control you.", author: "Dan Millman" },
  { text: "The greatest glory in living lies not in never falling, but in rising every time we fall.", author: "Nelson Mandela" },
  { text: "Mental health is not a destination, but a process.", author: "Noam Shpancer" },
  { text: "You are enough just as you are.", author: "Meghan Markle" },
  { text: "Start where you are. Use what you have. Do what you can.", author: "Arthur Ashe" },
  { text: "Almost everything will work again if you unplug it for a few minutes, including you.", author: "Anne Lamott" },
  { text: "Self-care is how you take your power back.", author: "Lalah Delia" },
  { text: "Happiness can be found even in the darkest of times, if one only remembers to turn on the light.", author: "Albus Dumbledore" },
  { text: "তুমি তোমার নিজের জীবনের নায়ক।", author: "Bengali Proverb" },
  { text: "Your mental health is a priority. Your happiness is essential. Your self-care is a necessity.", author: "Unknown" }
];

function displayDailyQuote() {
  const card = document.querySelector('.daily-quote-card');
  if (!card) return;
  const q = quotes[Math.floor(Math.random() * quotes.length)];
  card.innerHTML = `
    <blockquote>"${q.text}"</blockquote>
    <cite>— ${q.author}</cite>
  `;
}

// ---------- Scroll Animations (Intersection Observer) ----------
function initScrollAnimations() {
  const els = document.querySelectorAll('.animate-on-scroll');
  if (!els.length) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const el = entry.target;
        const delay = el.dataset.delay || 0;
        el.style.transitionDelay = `${delay}ms`;
        el.classList.add('visible');
        observer.unobserve(el); // animate once
      }
    });
  }, { threshold: 0.1 });

  els.forEach((el) => observer.observe(el));
}

// ---------- Smooth Scroll Navigation ----------
function initSmoothScroll() {
  document.querySelectorAll('.nav-link').forEach((link) => {
    link.addEventListener('click', (e) => {
      const href = link.getAttribute('href');
      if (!href || !href.startsWith('#')) return;

      e.preventDefault();
      const target = document.querySelector(href);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
      }

      // Close mobile menu after navigation
      document.querySelector('.nav-menu')?.classList.remove('active');
      document.querySelector('.nav-toggle')?.classList.remove('active');
    });
  });
}

// ---------- Mobile Menu Toggle ----------
function initMobileMenu() {
  const toggle = document.querySelector('.nav-toggle');
  const menu = document.querySelector('.nav-menu');
  if (!toggle || !menu) return;

  toggle.addEventListener('click', () => {
    menu.classList.toggle('active');
    toggle.classList.toggle('active');
  });

  // Close when clicking outside the menu
  document.addEventListener('click', (e) => {
    if (!menu.contains(e.target) && !toggle.contains(e.target)) {
      menu.classList.remove('active');
      toggle.classList.remove('active');
    }
  });
}

// ---------- Navbar Scroll Effect ----------
function initNavbarScroll() {
  const navbar = document.querySelector('.navbar');
  if (!navbar) return;

  const onScroll = () => {
    navbar.classList.toggle('scrolled', window.scrollY > 50);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll(); // run once on load
}

// ---------- Interactive Wellbeing Assessment ----------
const assessmentQuestions = [
  {
    question: "How are you feeling today overall?",
    options: [
      { emoji: "😊", label: "Great", score: 5 },
      { emoji: "🙂", label: "Good", score: 4 },
      { emoji: "😐", label: "Okay", score: 3 },
      { emoji: "😔", label: "Low", score: 2 },
      { emoji: "😢", label: "Struggling", score: 1 }
    ]
  },
  {
    question: "How well did you sleep last night?",
    options: [
      { emoji: "😴", label: "Very well", score: 5 },
      { emoji: "🛌", label: "Decent", score: 4 },
      { emoji: "😑", label: "So-so", score: 3 },
      { emoji: "😩", label: "Poorly", score: 2 },
      { emoji: "🫠", label: "Barely", score: 1 }
    ]
  },
  {
    question: "Have you connected with someone you care about recently?",
    options: [
      { emoji: "🤗", label: "Yes, today", score: 5 },
      { emoji: "📱", label: "Texted someone", score: 4 },
      { emoji: "🤔", label: "Not recently", score: 3 },
      { emoji: "😶", label: "Been a while", score: 2 },
      { emoji: "🏝️", label: "Feeling isolated", score: 1 }
    ]
  },
  {
    question: "How motivated do you feel about your goals?",
    options: [
      { emoji: "🔥", label: "On fire", score: 5 },
      { emoji: "💪", label: "Motivated", score: 4 },
      { emoji: "🤷", label: "Neutral", score: 3 },
      { emoji: "😮‍💨", label: "Unmotivated", score: 2 },
      { emoji: "😞", label: "Lost", score: 1 }
    ]
  },
  {
    question: "What's your energy level right now?",
    options: [
      { emoji: "⚡", label: "Energized", score: 5 },
      { emoji: "🌟", label: "Good", score: 4 },
      { emoji: "🔋", label: "Moderate", score: 3 },
      { emoji: "🪫", label: "Low", score: 2 },
      { emoji: "😴", label: "Drained", score: 1 }
    ]
  }
];

let assessmentAnswers = [];
let currentQuestion = 0;

function initAssessment() {
  const container = document.querySelector('.assessment-container');
  if (!container) return;

  assessmentAnswers = [];
  currentQuestion = 0;
  showQuestion(0);
}

function showQuestion(index) {
  const container = document.querySelector('.assessment-container');
  if (!container) return;

  const q = assessmentQuestions[index];
  const progress = ((index) / assessmentQuestions.length) * 100;

  container.innerHTML = `
    <div class="assessment-progress">
      <div class="progress-bar" style="width: ${progress}%"></div>
    </div>
    <p class="assessment-step">Question ${index + 1} of ${assessmentQuestions.length}</p>
    <h3 class="assessment-question">${q.question}</h3>
    <div class="assessment-options">
      ${q.options.map((opt) => `
        <button class="assessment-btn" data-score="${opt.score}"
                onclick="selectAnswer(${index}, ${opt.score}, this)">
          <span class="assessment-emoji">${opt.emoji}</span>
          <span class="assessment-label">${opt.label}</span>
        </button>
      `).join('')}
    </div>
  `;

  // Fade-in animation
  requestAnimationFrame(() => container.classList.add('fade-in'));
}

function selectAnswer(questionIndex, score, btnEl) {
  // Highlight the selected button
  document.querySelectorAll('.assessment-btn').forEach((b) => b.classList.remove('selected'));
  btnEl.classList.add('selected');

  // Record answer
  assessmentAnswers[questionIndex] = score;

  // Auto-advance after a brief pause
  setTimeout(() => {
    const container = document.querySelector('.assessment-container');
    container?.classList.remove('fade-in');

    setTimeout(() => {
      if (questionIndex + 1 < assessmentQuestions.length) {
        currentQuestion = questionIndex + 1;
        showQuestion(currentQuestion);
      } else {
        showResults();
      }
    }, 200);
  }, 600);
}

function showResults() {
  const container = document.querySelector('.assessment-container');
  if (!container) return;

  const total = assessmentAnswers.reduce((sum, s) => sum + s, 0);
  let category, emoji, color, message, showCrisis = false;

  if (total >= 21) {
    category = "Thriving"; emoji = "🌟"; color = "#22c55e";
    message = "You're doing amazing! Keep nurturing your wellbeing.";
  } else if (total >= 16) {
    category = "Doing Well"; emoji = "😊"; color = "#14b8a6";
    message = "You're on a good track. Small daily habits can keep you here.";
  } else if (total >= 11) {
    category = "Managing"; emoji = "🤔"; color = "#f59e0b";
    message = "You're holding up. eBondhu can help you build better routines.";
  } else if (total >= 6) {
    category = "Needs Attention"; emoji = "💙"; color = "#3b82f6";
    message = "It's okay to not be okay. Let's work on this together.";
  } else {
    category = "Critical"; emoji = "❤️"; color = "#ef4444"; showCrisis = true;
    message = "We care about you. Please consider reaching out to someone you trust or a helpline.";
  }

  const pct = Math.round((total / 25) * 100);

  container.innerHTML = `
    <div class="assessment-result">
      <div class="result-score-circle" style="--score-color: ${color}">
        <span class="result-score-number" data-target="${total}">0</span>
        <span class="result-score-total">/ 25</span>
      </div>
      <div class="result-badge" style="background: ${color}20; color: ${color}; border: 1px solid ${color}50">
        ${emoji} ${category}
      </div>
      <p class="result-message">${message}</p>
      ${showCrisis ? `
        <a href="tel:16789" class="btn btn-crisis">
          📞 Call Kaan Pete Roi — 16789
        </a>
      ` : ''}
      <div class="result-actions">
        <button class="btn btn-primary" onclick="resetAssessment()">🔄 Take Again</button>
        <a href="#download" class="btn btn-glow">Start Your Journey ✨</a>
      </div>
    </div>
  `;

  // Animate the score number counting up
  animateValue(container.querySelector('.result-score-number'), 0, total, 1200);
  container.classList.add('fade-in');
}

function resetAssessment() {
  assessmentAnswers = [];
  currentQuestion = 0;

  const container = document.querySelector('.assessment-container');
  container?.classList.remove('fade-in');
  setTimeout(() => initAssessment(), 200);
}

// ---------- Parallax Effect on Hero Orbs ----------
function initParallax() {
  const orbs = document.querySelectorAll('.hero-orb');
  if (!orbs.length) return;

  document.addEventListener('mousemove', (e) => {
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const dx = (e.clientX - cx) / cx; // -1 to 1
    const dy = (e.clientY - cy) / cy;

    orbs.forEach((orb, i) => {
      const depth = (i + 1) * 15; // vary intensity per orb
      orb.style.transform = `translate(${dx * depth}px, ${dy * depth}px)`;
    });
  });
}

// ---------- Counter Animation ----------
function animateValue(el, start, end, duration) {
  if (!el) return;
  const range = end - start;
  const startTime = performance.now();

  function step(now) {
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    // Ease-out cubic
    const ease = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(start + range * ease);
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function initCounters() {
  const counters = document.querySelectorAll('.stat-number');
  if (!counters.length) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const el = entry.target;
        const target = parseInt(el.dataset.target, 10) || 0;
        animateValue(el, 0, target, 2000);
        observer.unobserve(el);
      }
    });
  }, { threshold: 0.3 });

  counters.forEach((c) => observer.observe(c));
}

// ---------- Active Nav Link Highlighting ----------
function initActiveNav() {
  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('.nav-link');
  if (!sections.length || !navLinks.length) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const id = entry.target.getAttribute('id');
        navLinks.forEach((link) => {
          link.classList.toggle('active', link.getAttribute('href') === `#${id}`);
        });
      }
    });
  }, { threshold: 0.35, rootMargin: '-80px 0px -40% 0px' });

  sections.forEach((section) => observer.observe(section));
}

// ---------- Bootstrap Everything on DOM Ready ----------
document.addEventListener('DOMContentLoaded', () => {
  document.body.classList.add('loaded');

  displayDailyQuote();
  initScrollAnimations();
  initSmoothScroll();
  initMobileMenu();
  initNavbarScroll();
  initAssessment();
  initParallax();
  initCounters();
  initActiveNav();
});
