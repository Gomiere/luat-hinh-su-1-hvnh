(function () {
  'use strict';

  const DATA = window.LECTURE_DATA || { slides: [], quiz: [], irac_cases: [] };
  const STORAGE_THEME = 'lhs1_theme';
  const STORAGE_TIME = 'lhs1_video_time';
  const STORAGE_WATCHED = 'lhs1_watched_slides';

  let currentSlideIdx = 0;
  let watchedSet = new Set(JSON.parse(localStorage.getItem(STORAGE_WATCHED) || '[]'));
  let quizState = {};

  const videoEl = document.getElementById('lecture-video');
  const chapterListEl = document.getElementById('chapter-list');
  const searchInputEl = document.getElementById('slide-search-input');
  const progressReadoutEl = document.getElementById('watched-progress-readout');

  // Theme initialization
  function initTheme() {
    const saved = localStorage.getItem(STORAGE_THEME);
    if (saved === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
    }
    updateThemeButtonLabel();
    const btn = document.getElementById('btn-toggle-theme');
    if (btn) {
      btn.addEventListener('click', function () {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        if (isDark) {
          document.documentElement.removeAttribute('data-theme');
          localStorage.setItem(STORAGE_THEME, 'light');
        } else {
          document.documentElement.setAttribute('data-theme', 'dark');
          localStorage.setItem(STORAGE_THEME, 'dark');
        }
        updateThemeButtonLabel();
      });
    }
  }

  function updateThemeButtonLabel() {
    const btn = document.getElementById('btn-toggle-theme');
    if (!btn) return;
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    btn.textContent = isDark ? 'Giao diện Sáng' : 'Giao diện Tối';
  }

  // Primary View Tabs
  function initTabs() {
    const tabs = document.querySelectorAll('.nav-tab');
    const panels = document.querySelectorAll('.view-panel');

    function activateTab(targetId) {
      tabs.forEach(function (t) {
        const match = t.getAttribute('data-target') === targetId;
        t.classList.toggle('active', match);
        t.setAttribute('aria-selected', match ? 'true' : 'false');
      });
      panels.forEach(function (p) {
        p.classList.toggle('active', p.id === targetId);
      });
      if (history.replaceState) {
        history.replaceState(null, '', '#' + targetId.replace('panel-', ''));
      }
    }

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        activateTab(tab.getAttribute('data-target'));
      });
    });

    const hash = (window.location.hash || '').replace('#', '');
    if (['video', 'theory', 'practice', 'summary'].indexOf(hash) !== -1) {
      activateTab('panel-' + hash);
    }
  }

  // Format bold prefix before colon safely
  function formatBulletHTML(text) {
    const escaped = escapeHTML(text);
    const colonIdx = escaped.indexOf(':');
    if (colonIdx > 0 && colonIdx < 95) {
      return '<strong>' + escaped.slice(0, colonIdx + 1) + '</strong>' + escaped.slice(colonIdx + 1);
    }
    return escaped;
  }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function updateProgressSummary() {
    if (!progressReadoutEl) return;
    progressReadoutEl.textContent = 'Đã học ' + watchedSet.size + ' / ' + DATA.slides.length + ' slide';
  }

  function renderActiveSlideCard(idx) {
    const s = DATA.slides[idx];
    if (!s) return;
    currentSlideIdx = idx;

    const partEl = document.getElementById('active-slide-part');
    const timeEl = document.getElementById('active-slide-time');
    const titleEl = document.getElementById('active-slide-title');
    const citEl = document.getElementById('active-slide-citation');
    const bulletsEl = document.getElementById('active-slide-bullets');
    const boxTitleEl = document.getElementById('active-box-title');
    const boxBodyEl = document.getElementById('active-box-body');
    const transcriptEl = document.getElementById('active-slide-transcript');

    if (partEl) partEl.textContent = 'Slide ' + String(s.num).padStart(2, '0') + ' / ' + DATA.slides.length + '  |  ' + s.part;
    if (timeEl) timeEl.textContent = 'Mốc phát: ' + s.timestamp;
    if (titleEl) titleEl.textContent = s.title;
    if (citEl) citEl.textContent = s.citation;
    if (bulletsEl) {
      bulletsEl.innerHTML = s.bullets
        .map(function (b, i) {
          return '<li><span class="point-num">0' + (i + 1) + '</span><span>' + formatBulletHTML(b) + '</span></li>';
        })
        .join('');
    }
    if (boxTitleEl) boxTitleEl.textContent = s.box_title;
    if (boxBodyEl) boxBodyEl.textContent = s.box_text;
    if (transcriptEl) transcriptEl.textContent = s.narration;

    document.querySelectorAll('.chapter-item').forEach(function (btn) {
      const bIdx = Number(btn.getAttribute('data-idx'));
      btn.classList.toggle('active', bIdx === idx);
    });
  }

  function renderChapterList(filterQuery) {
    if (!chapterListEl) return;
    const q = (filterQuery || '').trim().toLowerCase();
    chapterListEl.innerHTML = '';

    DATA.slides.forEach(function (s, idx) {
      if (q) {
        const hay = (s.title + ' ' + s.part + ' ' + s.citation + ' ' + s.bullets.join(' ')).toLowerCase();
        if (hay.indexOf(q) === -1) return;
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btn-slide-' + s.num;
      btn.className = 'chapter-item' + (idx === currentSlideIdx ? ' active' : '');
      btn.setAttribute('data-idx', String(idx));

      const isWatched = watchedSet.has(s.num);
      btn.innerHTML =
        '<div class="chapter-item-top">' +
        '<span>SLIDE ' + String(s.num).padStart(2, '0') + ' (' + escapeHTML(s.timestamp) + ')</span>' +
        (isWatched ? '<span class="watched-dot">Đã xem</span>' : '') +
        '</div>' +
        '<div class="chapter-item-title">' + escapeHTML(s.title) + '</div>';

      btn.addEventListener('click', function () {
        renderActiveSlideCard(idx);
        if (videoEl) {
          videoEl.currentTime = s.start_sec;
          videoEl.play().catch(function () {});
        }
      });
      chapterListEl.appendChild(btn);
    });
  }

  function initVideoPlayer() {
    if (!DATA.slides.length) return;
    renderChapterList('');
    renderActiveSlideCard(0);
    updateProgressSummary();

    if (searchInputEl) {
      searchInputEl.addEventListener('input', function () {
        renderChapterList(searchInputEl.value);
      });
    }

    if (!videoEl) return;

    // Restore saved position
    videoEl.addEventListener('loadedmetadata', function () {
      const savedTime = parseFloat(localStorage.getItem(STORAGE_TIME) || '0');
      if (savedTime > 5 && savedTime < videoEl.duration - 10) {
        videoEl.currentTime = savedTime;
      }
    });

    let lastSave = 0;
    videoEl.addEventListener('timeupdate', function () {
      const t = videoEl.currentTime;
      let foundIdx = 0;
      for (let i = 0; i < DATA.slides.length; i++) {
        if (t >= DATA.slides[i].start_sec) {
          foundIdx = i;
        } else {
          break;
        }
      }

      const slideObj = DATA.slides[foundIdx];
      if (slideObj && !watchedSet.has(slideObj.num) && t - slideObj.start_sec > 8) {
        watchedSet.add(slideObj.num);
        localStorage.setItem(STORAGE_WATCHED, JSON.stringify(Array.from(watchedSet)));
        updateProgressSummary();
        renderChapterList(searchInputEl ? searchInputEl.value : '');
      }

      if (foundIdx !== currentSlideIdx) {
        renderActiveSlideCard(foundIdx);
      }

      if (Math.abs(t - lastSave) > 4) {
        localStorage.setItem(STORAGE_TIME, String(Math.floor(t)));
        lastSave = t;
      }
    });

    // Transport buttons
    const btnPrevSlide = document.getElementById('btn-prev-slide');
    const btnNextSlide = document.getElementById('btn-next-slide');
    const btnBack10 = document.getElementById('btn-back-10s');
    const btnFwd10 = document.getElementById('btn-fwd-10s');

    if (btnPrevSlide) {
      btnPrevSlide.addEventListener('click', function () {
        const nextIdx = Math.max(0, currentSlideIdx - 1);
        renderActiveSlideCard(nextIdx);
        videoEl.currentTime = DATA.slides[nextIdx].start_sec;
      });
    }
    if (btnNextSlide) {
      btnNextSlide.addEventListener('click', function () {
        const nextIdx = Math.min(DATA.slides.length - 1, currentSlideIdx + 1);
        renderActiveSlideCard(nextIdx);
        videoEl.currentTime = DATA.slides[nextIdx].start_sec;
      });
    }
    if (btnBack10) {
      btnBack10.addEventListener('click', function () {
        videoEl.currentTime = Math.max(0, videoEl.currentTime - 10);
      });
    }
    if (btnFwd10) {
      btnFwd10.addEventListener('click', function () {
        videoEl.currentTime = Math.min(videoEl.duration || 3681, videoEl.currentTime + 10);
      });
    }

    // Speed controls
    document.querySelectorAll('.speed-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const rate = parseFloat(btn.getAttribute('data-rate') || '1');
        videoEl.playbackRate = rate;
        document.querySelectorAll('.speed-btn').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
      });
    });
  }

  // Practice View: True/False & IRAC
  function initPractice() {
    const subBtnQuiz = document.getElementById('btn-sub-quiz');
    const subBtnIrac = document.getElementById('btn-sub-irac');
    const quizBox = document.getElementById('practice-quiz-container');
    const iracBox = document.getElementById('practice-irac-container');
    const scoreEl = document.getElementById('quiz-score-readout');
    const resetBtn = document.getElementById('btn-reset-quiz');

    if (subBtnQuiz && subBtnIrac && quizBox && iracBox) {
      subBtnQuiz.addEventListener('click', function () {
        subBtnQuiz.classList.add('active');
        subBtnIrac.classList.remove('active');
        quizBox.style.display = 'flex';
        iracBox.style.display = 'none';
      });
      subBtnIrac.addEventListener('click', function () {
        subBtnIrac.classList.add('active');
        subBtnQuiz.classList.remove('active');
        iracBox.style.display = 'flex';
        quizBox.style.display = 'none';
      });
    }

    function updateScore() {
      if (!scoreEl) return;
      const answered = Object.keys(quizState).length;
      const correct = Object.values(quizState).filter(Boolean).length;
      scoreEl.textContent = 'Điểm nhận định: ' + correct + ' / ' + DATA.quiz.length + ' (Đã làm ' + answered + ')';
    }

    function renderQuiz() {
      if (!quizBox) return;
      quizState = {};
      updateScore();
      quizBox.innerHTML = '';

      DATA.quiz.forEach(function (q, index) {
        const card = document.createElement('article');
        card.className = 'quiz-card';
        card.id = 'card-' + q.id;

        card.innerHTML =
          '<div class="card-eyebrow">Câu nhận định ' + String(index + 1).padStart(2, '0') + '  |  ' + escapeHTML(q.topic) + '</div>' +
          '<p class="quiz-statement">' + escapeHTML(q.statement) + '</p>' +
          '<div class="tf-actions">' +
          '<button type="button" class="btn tf-btn" id="btn-true-' + q.id + '" data-choice="true">Nhận định Đúng</button>' +
          '<button type="button" class="btn tf-btn" id="btn-false-' + q.id + '" data-choice="false">Nhận định Sai</button>' +
          '</div>' +
          '<div class="quiz-feedback" id="fb-' + q.id + '">' +
          '<p><strong>Khẳng định:</strong> ' + (q.answer ? 'Đúng.' : 'Sai.') + '</p>' +
          '<p><strong>Cơ sở pháp lý:</strong> ' + escapeHTML(q.legal_basis) + '</p>' +
          '<p><strong>Giải thích trực diện:</strong> ' + escapeHTML(q.explanation) + '</p>' +
          '</div>';

        const btns = card.querySelectorAll('.tf-btn');
        const fb = card.querySelector('.quiz-feedback');

        btns.forEach(function (b) {
          b.addEventListener('click', function () {
            if (Object.prototype.hasOwnProperty.call(quizState, q.id)) return;
            const userVal = b.getAttribute('data-choice') === 'true';
            const isRight = userVal === q.answer;
            quizState[q.id] = isRight;
            updateScore();

            btns.forEach(function (btnItem) {
              const val = btnItem.getAttribute('data-choice') === 'true';
              if (val === q.answer) {
                btnItem.classList.add('correct-choice');
              } else if (btnItem === b && !isRight) {
                btnItem.classList.add('wrong-choice');
              }
            });
            fb.classList.add('visible');
          });
        });

        quizBox.appendChild(card);
      });
    }

    function renderIrac() {
      if (!iracBox) return;
      iracBox.innerHTML = '';
      DATA.irac_cases.forEach(function (c) {
        const card = document.createElement('article');
        card.className = 'irac-card';
        card.id = 'card-' + c.id;
        card.innerHTML =
          '<div class="card-eyebrow">' + escapeHTML(c.badge) + '</div>' +
          '<h3 class="irac-title">' + escapeHTML(c.title) + '</h3>' +
          '<div class="irac-prompt"><strong>Đề bài tình huống:</strong> ' + escapeHTML(c.prompt) + '</div>' +
          '<button type="button" class="btn btn-primary" id="btn-reveal-' + c.id + '">Mở Lời giải Chuẩn Mô hình IRAC Một Đường Thẳng</button>' +
          '<div class="irac-steps" id="steps-' + c.id + '">' +
          '<div class="irac-row"><span class="irac-step-label">I (Vấn đề pháp lý)</span><span>' + escapeHTML(c.issue) + '</span></div>' +
          '<div class="irac-row"><span class="irac-step-label">R (Quy định pháp luật)</span><span>' + escapeHTML(c.rule) + '</span></div>' +
          '<div class="irac-row"><span class="irac-step-label">A (Áp dụng phân tích)</span><span>' + escapeHTML(c.application) + '</span></div>' +
          '<div class="irac-row"><span class="irac-step-label">C (Kết luận pháp lý)</span><span>' + escapeHTML(c.conclusion) + '</span></div>' +
          '</div>';

        const toggleBtn = card.querySelector('#btn-reveal-' + c.id);
        const stepsDiv = card.querySelector('#steps-' + c.id);
        toggleBtn.addEventListener('click', function () {
          const open = stepsDiv.classList.toggle('visible');
          toggleBtn.textContent = open
            ? 'Ẩn Lời giải IRAC để Tự Luyện Lại'
            : 'Mở Lời giải Chuẩn Mô hình IRAC Một Đường Thẳng';
        });
        iracBox.appendChild(card);
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', renderQuiz);
    }

    renderQuiz();
    renderIrac();
  }

  document.addEventListener('DOMContentLoaded', function () {
    initTheme();
    initTabs();
    initVideoPlayer();
    initPractice();
  });
})();
