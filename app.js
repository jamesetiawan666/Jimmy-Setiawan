const STORAGE_KEY = 'jimmy_setiawan_bookmarks_v1';
const READ_PROGRESS_KEY = 'jimmy_setiawan_read_chapters_v1';
const NOTES_KEY = 'jimmy_setiawan_reader_notes_v1';

const state = {
  filter: 'all',
  search: '',
  bookmarks: new Set(),
  readChapters: {}, // { [bookId]: string[] of chapterKeys }
  notes: {}, // { [bookId]: string }
  activeBookId: null,
  activeTab: 'chapters', // 'chapters' | 'overview' | 'notes'
  readerTheme: 'sepia',
  readerFontSize: 18,
  testimonialIdx: 0,
  lastFocusedEl: null,
  mobileTocOpen: false
};

function loadPersistedState() {
  try {
    const rawBm = localStorage.getItem(STORAGE_KEY);
    if (rawBm) JSON.parse(rawBm).forEach((id) => state.bookmarks.add(id));
    const rawProg = localStorage.getItem(READ_PROGRESS_KEY);
    if (rawProg) state.readChapters = JSON.parse(rawProg) || {};
    const rawNotes = localStorage.getItem(NOTES_KEY);
    if (rawNotes) state.notes = JSON.parse(rawNotes) || {};
  } catch (_) {}
}

function saveBookmarks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...state.bookmarks]));
  } catch (_) {}
}

function saveReadProgress() {
  try {
    localStorage.setItem(READ_PROGRESS_KEY, JSON.stringify(state.readChapters));
  } catch (_) {}
}

function saveNotes() {
  try {
    localStorage.setItem(NOTES_KEY, JSON.stringify(state.notes));
  } catch (_) {}
}

function getAllChaptersFlat(book) {
  const flat = [];
  let idx = 0;
  book.parts.forEach((part, pIdx) => {
    part.chapters.forEach((ch, cIdx) => {
      idx += 1;
      flat.push({
        key: `${book.id}-ch-${idx}`,
        index: idx,
        partIndex: pIdx,
        partTitle: part.partTitle,
        ...ch
      });
    });
  });
  return flat;
}

function getReadCount(book) {
  const list = state.readChapters[book.id] || [];
  const total = getAllChaptersFlat(book).length;
  return { read: list.length, total };
}

function showToast(msg) {
  const el = document.getElementById('toast-notice');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 2600);
}

function getFilteredBooks() {
  return BOOK_SUMMARIES.filter((b) => {
    const matchCat = state.filter === 'all' || b.category === state.filter;
    const q = state.search.trim().toLowerCase();
    const matchSearch =
      !q ||
      b.title.toLowerCase().includes(q) ||
      b.author.toLowerCase().includes(q) ||
      b.categoryLabel.toLowerCase().includes(q) ||
      b.tagline.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });
}

function renderBooks() {
  const grid = document.getElementById('books-grid');
  const emptyState = document.getElementById('books-empty');
  if (!grid) return;

  const list = getFilteredBooks();
  if (list.length === 0) {
    grid.innerHTML = '';
    emptyState.classList.remove('hidden');
    return;
  }
  emptyState.classList.add('hidden');

  grid.innerHTML = list
    .map((book, idx) => {
      const saved = state.bookmarks.has(book.id);
      const staggerClass = list.length === 3 && idx === 1 ? 'lg:-mt-10' : '';
      const prog = getReadCount(book);
      const pct = prog.total > 0 ? Math.round((prog.read / prog.total) * 100) : 0;

      return `
        <article class="book-showcase-card flex flex-col justify-between p-6 sm:p-8 rounded-sm ${staggerClass}" data-book-id="${book.id}">
          <div>
            <div class="flex items-center justify-between mb-5">
              <span class="font-display text-2xl text-[#9A5524] font-medium tracking-wide">${book.number}</span>
              <span class="text-[11px] font-medium uppercase tracking-[0.14em] text-[#6E655E] bg-white px-3 py-1 rounded-full border border-[#E6DBD3]">
                ${book.categoryLabel}
              </span>
            </div>

            <button
              type="button"
              class="block w-full text-left bg-transparent border-0 p-0 cursor-pointer group"
              onclick="openBookReader('${book.id}', this)"
              aria-label="Baca rangkuman lengkap ${book.chapterCountLabel} buku ${book.title}"
            >
              <div class="book-cover-frame mb-7 bg-[#E9DDD4]">
                <img
                  src="${book.cover}"
                  alt="Sampul buku ${book.title} oleh ${book.author}"
                  class="w-full h-full object-cover"
                />
              </div>
            </button>

            <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#6E655E] mb-2.5">
              <span class="inline-flex items-center gap-1 font-semibold text-[#9A5524]">
                <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
                ${book.chapterCountLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span class="inline-flex items-center gap-1">
                <svg class="w-3.5 h-3.5 text-[#9A5524]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
                ${book.readTime}
              </span>
            </div>

            <h3 class="font-display text-2xl sm:text-[1.65rem] leading-tight text-[#141210] font-medium mb-1">
              ${book.title}
            </h3>
            <p class="text-xs uppercase tracking-[0.14em] text-[#9A5524] font-medium mb-3">
              ${book.author} · ${book.pagesOriginal}
            </p>
            <p class="text-sm text-[#524B45] leading-relaxed mb-5">
              ${book.tagline}
            </p>

            ${
              prog.read > 0
                ? `<div class="mb-5">
                    <div class="flex items-center justify-between text-[11px] text-[#6E655E] mb-1">
                      <span>Progres Baca Anda</span>
                      <span class="font-semibold text-[#9A5524]">${prog.read}/${prog.total} Bab (${pct}%)</span>
                    </div>
                    <div class="h-1.5 rounded-full bg-[#E8DDD4] overflow-hidden">
                      <div class="h-full bg-[#9A5524]" style="width:${pct}%"></div>
                    </div>
                  </div>`
                : ''
            }
          </div>

          <div class="pt-4 border-t border-[#E6DBD3] flex items-center justify-between gap-3">
            <button
              type="button"
              onclick="openBookReader('${book.id}', this)"
              class="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#070707] text-[#F7F3EF] text-xs font-medium uppercase tracking-[0.14em] rounded-full hover:bg-[#9A5524] transition-colors cursor-pointer"
            >
              <span>Baca Lengkap</span>
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M13 5l7 7-7 7"/></svg>
            </button>

            <button
              type="button"
              onclick="toggleBookmark('${book.id}')"
              aria-pressed="${saved}"
              aria-label="${saved ? 'Hapus dari daftar baca' : 'Simpan ke daftar baca'}: ${book.title}"
              class="w-11 h-11 shrink-0 inline-flex items-center justify-center rounded-full border transition-colors cursor-pointer ${
                saved
                  ? 'bg-[#9A5524] border-[#9A5524] text-white'
                  : 'bg-white border-[#DDD0C6] text-[#141210] hover:border-[#070707]'
              }"
            >
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="${saved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path d="M6 4h12a1 1 0 0 1 1 1v16l-7-4.5L5 21V5a1 1 0 0 1 1-1z"/>
              </svg>
            </button>
          </div>
        </article>
      `;
    })
    .join('');
}

function updateBookmarkUI() {
  const countEl = document.getElementById('bookmark-count');
  const n = state.bookmarks.size;
  if (countEl) countEl.textContent = String(n);
  renderBookmarkDrawer();
}

function toggleBookmark(bookId) {
  const book = BOOK_SUMMARIES.find((b) => b.id === bookId);
  if (!book) return;
  if (state.bookmarks.has(bookId)) {
    state.bookmarks.delete(bookId);
    showToast(`Dihapus dari daftar baca: ${book.title.split(':')[0]}`);
  } else {
    state.bookmarks.add(bookId);
    showToast(`Disimpan ke daftar baca: ${book.title.split(':')[0]}`);
  }
  saveBookmarks();
  renderBooks();
  updateBookmarkUI();
  if (state.activeBookId === bookId) {
    updateReaderBookmarkBtn(bookId);
  }
}

function updateReaderBookmarkBtn(bookId) {
  const btn = document.getElementById('reader-bookmark-btn');
  if (!btn) return;
  const saved = state.bookmarks.has(bookId);
  btn.setAttribute('aria-pressed', String(saved));
  btn.innerHTML = saved
    ? `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 4h12a1 1 0 0 1 1 1v16l-7-4.5L5 21V5a1 1 0 0 1 1-1z"/></svg><span class="hidden sm:inline">Tersimpan</span>`
    : `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 4h12a1 1 0 0 1 1 1v16l-7-4.5L5 21V5a1 1 0 0 1 1-1z"/></svg><span class="hidden sm:inline">Simpan</span>`;
}

function toggleChapterRead(bookId, chapterKey) {
  if (!state.readChapters[bookId]) state.readChapters[bookId] = [];
  const arr = state.readChapters[bookId];
  const idx = arr.indexOf(chapterKey);
  if (idx >= 0) {
    arr.splice(idx, 1);
  } else {
    arr.push(chapterKey);
  }
  saveReadProgress();
  renderBooks();
  const book = BOOK_SUMMARIES.find((b) => b.id === bookId);
  if (book && state.activeBookId === bookId) {
    renderReaderSidebar(book);
    // Update just the chapter button state in-place without losing scroll position
    const btn = document.querySelector(`[data-complete-btn="${chapterKey}"]`);
    if (btn) {
      const done = arr.includes(chapterKey);
      btn.setAttribute('aria-pressed', String(done));
      btn.className = done
        ? 'min-h-[38px] px-3.5 rounded-full bg-[#9A5524] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer border-0 transition-colors'
        : 'min-h-[38px] px-3.5 rounded-full border reader-border bg-transparent text-inherit text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:border-[#9A5524] transition-colors';
      btn.innerHTML = done
        ? `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M20 6L9 17l-5-5" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Bab Selesai Dibaca</span>`
        : `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/></svg><span>Tandai Selesai</span>`;
    }
  }
}

function renderReaderSidebar(book) {
  const sidebarList = document.getElementById('reader-toc-list');
  const mobileList = document.getElementById('mobile-toc-list');
  const progSummary = document.getElementById('reader-toc-progress');
  const readList = state.readChapters[book.id] || [];
  const flat = getAllChaptersFlat(book);

  if (progSummary) {
    progSummary.textContent = `${readList.length} dari ${flat.length} bab selesai`;
  }

  let runningIndex = 0;
  const html = book.parts
    .map((part) => {
      const chItems = part.chapters
        .map((ch) => {
          runningIndex += 1;
          const key = `${book.id}-ch-${runningIndex}`;
          const done = readList.includes(key);
          return `
            <button
              type="button"
              class="toc-chapter-btn"
              data-toc-target="${key}"
              onclick="jumpToChapter('${key}')"
            >
              <span class="w-4 h-4 rounded-full shrink-0 mt-0.5 inline-flex items-center justify-center text-[10px] ${
                done
                  ? 'bg-[#9A5524] text-white'
                  : 'border reader-border reader-muted'
              }">
                ${done ? '✓' : runningIndex}
              </span>
              <span class="min-w-0">
                <span class="block text-[10px] uppercase tracking-[0.12em] text-[#9A5524] font-semibold">${ch.num}</span>
                <span class="block truncate">${ch.title.split('(')[0].trim()}</span>
              </span>
            </button>
          `;
        })
        .join('');

      return `
        <div class="mb-4">
          <p class="px-2.5 text-[10px] uppercase tracking-[0.16em] font-semibold reader-muted mb-1.5">${part.partTitle}</p>
          <div class="space-y-0.5">${chItems}</div>
        </div>
      `;
    })
    .join('');

  if (sidebarList) sidebarList.innerHTML = html;
  if (mobileList) mobileList.innerHTML = html;
}

function jumpToChapter(chapterKey) {
  if (state.activeTab !== 'chapters') {
    setReaderTab('chapters');
  }
  const mobileDropdown = document.getElementById('mobile-toc-dropdown');
  if (mobileDropdown) mobileDropdown.classList.add('hidden');
  state.mobileTocOpen = false;

  requestAnimationFrame(() => {
    const target = document.getElementById(chapterKey);
    const scroller = document.getElementById('reader-scroll-body');
    if (target && scroller) {
      const top = target.offsetTop - 20;
      scroller.scrollTo({ top, behavior: 'smooth' });
      document.querySelectorAll('.toc-chapter-btn').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-toc-target') === chapterKey);
      });
    }
  });
}

function setReaderTab(tabName) {
  state.activeTab = tabName;
  document.querySelectorAll('[data-reader-tab]').forEach((btn) => {
    btn.setAttribute('aria-selected', String(btn.getAttribute('data-reader-tab') === tabName));
  });
  const book = BOOK_SUMMARIES.find((b) => b.id === state.activeBookId);
  if (book) {
    renderReaderContent(book);
    const scrollBody = document.getElementById('reader-scroll-body');
    if (scrollBody) scrollBody.scrollTop = 0;
  }
}

function renderReaderContent(book) {
  const content = document.getElementById('reader-content');
  if (!content) return;

  const readList = state.readChapters[book.id] || [];
  const flat = getAllChaptersFlat(book);

  const heroBanner = `
    <div class="flex flex-col sm:flex-row gap-6 items-start pb-7 border-b reader-border">
      <img src="${book.cover}" alt="Sampul ${book.title}" class="w-24 sm:w-32 rounded shadow-lg shrink-0" />
      <div class="min-w-0">
        <p class="text-[11px] uppercase tracking-[0.18em] text-[#9A5524] font-semibold mb-1.5">
          Rangkuman Lengkap oleh Jimmy Setiawan · ${book.categoryLabel}
        </p>
        <h2 class="font-display text-3xl sm:text-4xl leading-tight font-medium mb-2">${book.title}</h2>
        <p class="text-sm reader-muted mb-3">
          Karya asli <strong>${book.author}</strong> (${book.year}) · ${book.pagesOriginal} → dibedah tuntas <strong>${book.chapterCountLabel}</strong> (${book.readTime})
        </p>
        <div class="flex flex-wrap gap-2 text-[11px]">
          <span class="px-3 py-1 rounded-full reader-subtle-bg border font-medium">${flat.length} Bab Terstruktur</span>
          <span class="px-3 py-1 rounded-full reader-subtle-bg border font-medium">${book.quotes.length} Kutipan Pilihan</span>
          <span class="px-3 py-1 rounded-full reader-subtle-bg border font-medium">Glosarium &amp; Refleksi</span>
        </div>
      </div>
    </div>
  `;

  if (state.activeTab === 'chapters') {
    let chCounter = 0;
    const partsHtml = book.parts
      .map((part, pIdx) => {
        const chaptersHtml = part.chapters
          .map((ch) => {
            chCounter += 1;
            const key = `${book.id}-ch-${chCounter}`;
            const done = readList.includes(key);
            return `
              <article id="${key}" class="scroll-mt-6 p-6 sm:p-8 rounded-lg reader-subtle-bg border space-y-4">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span class="inline-block text-[11px] uppercase tracking-[0.18em] text-[#9A5524] font-bold mb-1">
                      ${ch.num} · ${part.partTitle.split('—')[0].trim()}
                    </span>
                    <h4 class="font-display text-2xl sm:text-[1.75rem] leading-snug font-medium">
                      ${ch.title}
                    </h4>
                  </div>
                  <button
                    type="button"
                    data-complete-btn="${key}"
                    aria-pressed="${done}"
                    onclick="toggleChapterRead('${book.id}', '${key}')"
                    class="${
                      done
                        ? 'min-h-[38px] px-3.5 rounded-full bg-[#9A5524] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer border-0 transition-colors'
                        : 'min-h-[38px] px-3.5 rounded-full border reader-border bg-transparent text-inherit text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:border-[#9A5524] transition-colors'
                    }"
                  >
                    ${
                      done
                        ? `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M20 6L9 17l-5-5" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Bab Selesai Dibaca</span>`
                        : `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/></svg><span>Tandai Selesai</span>`
                    }
                  </button>
                </div>

                <p class="font-display italic text-lg sm:text-xl leading-snug text-[#9A5524] border-l-2 border-[#9A5524] pl-4 py-0.5">
                  "${ch.hook}"
                </p>

                <p class="font-reading leading-[1.88] reader-prose" style="font-size: ${state.readerFontSize}px">
                  ${ch.summary}
                </p>

                <div class="pt-4 border-t reader-border space-y-3">
                  <div class="flex items-start gap-2.5 text-sm leading-relaxed">
                    <span class="px-2 py-0.5 rounded bg-[#9A5524]/15 text-[#9A5524] text-[10px] font-bold uppercase tracking-[0.14em] shrink-0 mt-0.5">Intisari Bab</span>
                    <p class="m-0 font-medium">${ch.keyTakeaway}</p>
                  </div>

                  <div class="flex flex-wrap gap-1.5 pt-1">
                    ${ch.concepts
                      .map(
                        (c) => `<span class="text-[11px] px-2.5 py-0.5 rounded-full border reader-border reader-muted"># ${c}</span>`
                      )
                      .join('')}
                  </div>
                </div>
              </article>
            `;
          })
          .join('');

        return `
          <section class="pt-8 ${pIdx > 0 ? 'border-t reader-border' : ''}">
            <div class="mb-6">
              <p class="text-xs uppercase tracking-[0.2em] text-[#9A5524] font-semibold">${part.partTitle}</p>
              <p class="text-sm reader-muted mt-1">${part.partSubtitle}</p>
            </div>
            <div class="space-y-6">${chaptersHtml}</div>
          </section>
        `;
      })
      .join('');

    content.innerHTML = `
      ${heroBanner}
      <div class="py-6 space-y-8">
        <div class="p-5 rounded-lg reader-subtle-bg border">
          <p class="text-xs uppercase tracking-[0.16em] text-[#9A5524] font-semibold mb-2">Gambaran Besar Buku</p>
          <p class="font-reading leading-[1.85] reader-prose m-0" style="font-size: ${state.readerFontSize}px">${book.executiveSummary}</p>
        </div>

        ${partsHtml}

        <div class="p-6 sm:p-8 rounded-lg reader-subtle-bg border border-l-4 border-l-[#9A5524]">
          <p class="text-xs uppercase tracking-[0.18em] text-[#9A5524] font-bold mb-2">Refleksi Penutup Jimmy Setiawan</p>
          <p class="font-reading leading-[1.88] reader-prose m-0" style="font-size: ${state.readerFontSize}px">${book.jimmyReflection}</p>
          <div class="mt-5 flex flex-wrap gap-3">
            <button type="button" onclick="setReaderTab('overview')" class="min-h-[40px] px-4 rounded-full border reader-border bg-transparent text-inherit text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer hover:border-[#9A5524]">
              Lihat Glosarium &amp; Kutipan
            </button>
            <button type="button" onclick="setReaderTab('notes')" class="min-h-[40px] px-4 rounded-full bg-[#9A5524] text-white text-xs font-semibold uppercase tracking-[0.12em] border-0 cursor-pointer hover:opacity-90">
              Tulis Catatan Pribadi
            </button>
          </div>
        </div>
      </div>
    `;
  } else if (state.activeTab === 'overview') {
    content.innerHTML = `
      ${heroBanner}
      <div class="py-7 space-y-8">
        <section>
          <h3 class="font-display text-2xl sm:text-3xl font-medium mb-3">Ringkasan Eksekutif</h3>
          <p class="font-reading leading-[1.88] reader-prose" style="font-size: ${state.readerFontSize}px">${book.executiveSummary}</p>
        </section>

        <section>
          <h3 class="font-display text-2xl sm:text-3xl font-medium mb-4">Glosarium &amp; Konsep Kunci</h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            ${book.glossary
              .map(
                (g) => `
              <div class="p-5 rounded-lg reader-subtle-bg border">
                <h4 class="font-sans font-semibold text-sm text-[#9A5524] mb-1.5">${g.term}</h4>
                <p class="text-sm leading-relaxed reader-muted m-0">${g.desc}</p>
              </div>
            `
              )
              .join('')}
          </div>
        </section>

        <section>
          <h3 class="font-display text-2xl sm:text-3xl font-medium mb-4">Kutipan Ikonik Pilihan</h3>
          <div class="space-y-4">
            ${book.quotes
              .map(
                (q, idx) => `
              <blockquote class="p-5 sm:p-6 rounded-lg reader-subtle-bg border-l-4 border-l-[#9A5524] m-0">
                <p class="font-display italic text-xl sm:text-2xl leading-snug mb-3">"${q.text}"</p>
                <div class="flex flex-wrap items-center justify-between gap-3">
                  <cite class="text-xs uppercase tracking-[0.12em] not-italic reader-muted">— ${book.author} · ${q.context}</cite>
                  <button type="button" onclick="copyQuoteByIndex('${book.id}', ${idx})" class="text-xs font-semibold text-[#9A5524] hover:underline bg-transparent border-0 p-1 cursor-pointer">
                    Salin Kutipan
                  </button>
                </div>
              </blockquote>
            `
              )
              .join('')}
          </div>
        </section>

        <section class="p-6 sm:p-7 rounded-lg reader-subtle-bg border">
          <p class="text-xs uppercase tracking-[0.18em] text-[#9A5524] font-bold mb-2">Refleksi Kritis Jimmy Setiawan</p>
          <p class="font-reading leading-[1.88] reader-prose m-0" style="font-size: ${state.readerFontSize}px">${book.jimmyReflection}</p>
        </section>
      </div>
    `;
  } else {
    const existingNote = state.notes[book.id] || '';
    content.innerHTML = `
      ${heroBanner}
      <div class="py-7 space-y-8">
        <section>
          <h3 class="font-display text-2xl sm:text-3xl font-medium mb-4">Poin Refleksi &amp; Aksi Pembaca</h3>
          <ul class="space-y-3 list-none p-0 m-0">
            ${book.takeaways
              .map(
                (t, i) => `
              <li class="flex items-start gap-3.5 p-4 rounded-lg reader-subtle-bg border font-reading leading-[1.8] reader-prose" style="font-size: ${state.readerFontSize}px">
                <span class="w-6 h-6 rounded-full bg-[#9A5524] text-white text-xs font-sans font-semibold inline-flex items-center justify-center shrink-0 mt-1">${i + 1}</span>
                <span>${t}</span>
              </li>
            `
              )
              .join('')}
          </ul>
        </section>

        <section class="p-6 rounded-lg reader-subtle-bg border">
          <label for="personal-book-note" class="block font-display text-2xl font-medium mb-1">Catatan Bacaan Pribadi Anda</label>
          <p class="text-xs reader-muted mb-4">Tulis gagasan, pertanyaan, atau kutipan favorit Anda dari buku ini — tersimpan otomatis di browser Anda.</p>
          <textarea
            id="personal-book-note"
            rows="6"
            placeholder="Contoh: Gagasan paling membekas dari buku ini bagi saya adalah..."
            class="w-full p-4 rounded-md border reader-input text-sm leading-relaxed resize-y"
          >${existingNote.replace(/</g, '&lt;')}</textarea>
          <div class="mt-3 flex items-center justify-between gap-3">
            <span id="note-save-status" class="text-xs reader-muted">Tersimpan otomatis secara lokal</span>
            <button type="button" onclick="saveCurrentNote('${book.id}')" class="min-h-[40px] px-5 rounded-full bg-[#9A5524] text-white text-xs font-semibold uppercase tracking-[0.14em] border-0 cursor-pointer hover:opacity-90">
              Simpan Catatan
            </button>
          </div>
        </section>
      </div>
    `;
  }
}

function saveCurrentNote(bookId) {
  const ta = document.getElementById('personal-book-note');
  if (!ta) return;
  state.notes[bookId] = ta.value;
  saveNotes();
  const st = document.getElementById('note-save-status');
  if (st) st.textContent = 'Catatan berhasil disimpan!';
  showToast('Catatan bacaan pribadi disimpan');
}

function openBookReader(bookId, openerEl) {
  const book = BOOK_SUMMARIES.find((b) => b.id === bookId);
  if (!book) return;
  state.activeBookId = bookId;
  state.activeTab = 'chapters';
  state.lastFocusedEl = openerEl || document.activeElement;

  const modal = document.getElementById('reader-modal');
  const scrollBody = document.getElementById('reader-scroll-body');
  const progressBar = document.getElementById('reader-progress');
  const progressPct = document.getElementById('reader-progress-pct');

  document.getElementById('reader-header-title').textContent = `${book.number} · ${book.title.split(':')[0]}`;
  updateReaderBookmarkBtn(bookId);
  renderReaderSidebar(book);

  document.querySelectorAll('[data-reader-tab]').forEach((btn) => {
    btn.setAttribute('aria-selected', String(btn.getAttribute('data-reader-tab') === 'chapters'));
  });

  renderReaderContent(book);
  applyReaderTheme();
  scrollBody.scrollTop = 0;
  progressBar.style.width = '0%';
  if (progressPct) progressPct.textContent = '0%';

  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';

  document.getElementById('reader-close-btn')?.focus();
}

function closeBookReader() {
  const modal = document.getElementById('reader-modal');
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  if (state.lastFocusedEl && typeof state.lastFocusedEl.focus === 'function') {
    state.lastFocusedEl.focus();
  }
}

function toggleMobileToc() {
  const el = document.getElementById('mobile-toc-dropdown');
  if (!el) return;
  state.mobileTocOpen = !state.mobileTocOpen;
  el.classList.toggle('hidden', !state.mobileTocOpen);
}

function applyReaderTheme() {
  const panel = document.getElementById('reader-panel');
  if (!panel) return;
  panel.classList.remove('reader-theme-light', 'reader-theme-sepia', 'reader-theme-dark');
  panel.classList.add(`reader-theme-${state.readerTheme}`);
  document.querySelectorAll('[data-reader-theme]').forEach((btn) => {
    const active = btn.getAttribute('data-reader-theme') === state.readerTheme;
    btn.setAttribute('aria-pressed', String(active));
    btn.classList.toggle('ring-2', active);
    btn.classList.toggle('ring-[#9A5524]', active);
  });
}

function setReaderTheme(theme) {
  state.readerTheme = theme;
  applyReaderTheme();
}

function adjustReaderFont(delta) {
  state.readerFontSize = Math.max(15, Math.min(22, state.readerFontSize + delta));
  document.querySelectorAll('#reader-content .reader-prose').forEach((el) => {
    el.style.fontSize = `${state.readerFontSize}px`;
  });
}

function copyQuoteByIndex(bookId, idx) {
  const book = BOOK_SUMMARIES.find((b) => b.id === bookId);
  if (!book || !book.quotes[idx]) return;
  const q = book.quotes[idx];
  const text = `"${q.text}" — ${book.author} (${book.title.split(':')[0]}, dirangkum oleh Jimmy Setiawan)`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => showToast('Kutipan disalin ke papan klip'));
  } else {
    showToast('Kutipan siap dibagikan');
  }
}

/* Author Philosophy Modal */
function openStoryModal(openerEl) {
  state.lastFocusedEl = openerEl || document.activeElement;
  const modal = document.getElementById('story-modal');
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  document.getElementById('story-close-btn')?.focus();
}

function closeStoryModal() {
  const modal = document.getElementById('story-modal');
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  if (state.lastFocusedEl && typeof state.lastFocusedEl.focus === 'function') {
    state.lastFocusedEl.focus();
  }
}

/* Reading List Drawer */
function openBookmarkDrawer(openerEl) {
  state.lastFocusedEl = openerEl || document.activeElement;
  renderBookmarkDrawer();
  const drawer = document.getElementById('bookmark-drawer');
  drawer.classList.add('open');
  drawer.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  document.getElementById('drawer-close-btn')?.focus();
}

function closeBookmarkDrawer() {
  const drawer = document.getElementById('bookmark-drawer');
  drawer.classList.remove('open');
  drawer.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  if (state.lastFocusedEl && typeof state.lastFocusedEl.focus === 'function') {
    state.lastFocusedEl.focus();
  }
}

function renderBookmarkDrawer() {
  const container = document.getElementById('drawer-list');
  if (!container) return;
  const savedBooks = BOOK_SUMMARIES.filter((b) => state.bookmarks.has(b.id));

  if (savedBooks.length === 0) {
    container.innerHTML = `
      <div class="text-center py-12 px-4">
        <div class="w-12 h-12 mx-auto mb-4 rounded-full bg-[#FAF5F1] flex items-center justify-center text-[#9A5524]">
          <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 4h12a1 1 0 0 1 1 1v16l-7-4.5L5 21V5a1 1 0 0 1 1-1z"/></svg>
        </div>
        <p class="font-display text-xl text-[#141210] mb-2">Daftar Baca Masih Kosong</p>
        <p class="text-sm text-[#6E655E]">Klik ikon marka buku pada judul favorit Anda untuk menyimpannya dan dibaca kembali kapan saja.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = savedBooks
    .map(
      (b) => `
      <div class="flex gap-4 p-4 rounded-md bg-[#FAF5F1] border border-[#EAE0D8] items-center">
        <img src="${b.cover}" alt="${b.title}" class="w-14 h-20 object-cover rounded shadow-sm shrink-0" />
        <div class="min-w-0 flex-1">
          <p class="text-[11px] uppercase tracking-[0.14em] text-[#9A5524] font-medium">${b.author}</p>
          <h4 class="font-display text-lg leading-snug text-[#141210] truncate">${b.title}</h4>
          <p class="text-xs text-[#6E655E] mt-0.5">${b.chapterCountLabel} · ${b.readTime}</p>
          <div class="flex items-center gap-3 mt-2">
            <button type="button" onclick="closeBookmarkDrawer(); openBookReader('${b.id}')" class="text-xs font-semibold uppercase tracking-[0.12em] text-[#141210] hover:text-[#9A5524] bg-transparent border-0 p-0 cursor-pointer">Baca</button>
            <span class="text-[#D4C7BD]">·</span>
            <button type="button" onclick="toggleBookmark('${b.id}')" class="text-xs text-[#6E655E] hover:text-[#B91C1C] bg-transparent border-0 p-0 cursor-pointer">Hapus</button>
          </div>
        </div>
      </div>
    `
    )
    .join('');
}

/* Testimonial Carousel */
function renderTestimonial() {
  const item = TESTIMONIALS[state.testimonialIdx];
  const quoteEl = document.getElementById('testimonial-quote');
  const nameEl = document.getElementById('testimonial-name');
  const roleEl = document.getElementById('testimonial-role');
  const statusEl = document.getElementById('testimonial-status');
  if (!quoteEl) return;

  quoteEl.textContent = `"${item.quote}"`;
  nameEl.textContent = item.name;
  roleEl.textContent = item.role;
  statusEl.textContent = `Ulasan ${state.testimonialIdx + 1} dari ${TESTIMONIALS.length}`;
}

function stepTestimonial(dir) {
  state.testimonialIdx = (state.testimonialIdx + dir + TESTIMONIALS.length) % TESTIMONIALS.length;
  renderTestimonial();
}

/* Init */
document.addEventListener('DOMContentLoaded', () => {
  loadPersistedState();
  renderBooks();
  updateBookmarkUI();
  renderTestimonial();

  const header = document.getElementById('site-header');
  const onScroll = () => {
    if (header) header.classList.toggle('scrolled', window.scrollY > 36);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const menuBtn = document.getElementById('mobile-menu-btn');
  const mobileMenu = document.getElementById('mobile-menu');
  if (menuBtn && mobileMenu) {
    menuBtn.addEventListener('click', () => {
      const expanded = menuBtn.getAttribute('aria-expanded') === 'true';
      menuBtn.setAttribute('aria-expanded', String(!expanded));
      mobileMenu.classList.toggle('hidden', expanded);
    });
    mobileMenu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        menuBtn.setAttribute('aria-expanded', 'false');
        mobileMenu.classList.add('hidden');
      });
    });
  }

  document.querySelectorAll('[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filter = btn.getAttribute('data-filter');
      document.querySelectorAll('[data-filter]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      renderBooks();
    });
  });

  const searchInput = document.getElementById('book-search');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.search = e.target.value;
      renderBooks();
    });
  }

  // Reader scroll progress + active TOC highlight
  const scrollBody = document.getElementById('reader-scroll-body');
  const progressBar = document.getElementById('reader-progress');
  const progressPct = document.getElementById('reader-progress-pct');
  if (scrollBody && progressBar) {
    scrollBody.addEventListener('scroll', () => {
      const max = scrollBody.scrollHeight - scrollBody.clientHeight;
      const pct = max > 0 ? Math.min(100, Math.round((scrollBody.scrollTop / max) * 100)) : 0;
      progressBar.style.width = `${pct}%`;
      if (progressPct) progressPct.textContent = `${pct}%`;

      if (state.activeTab === 'chapters') {
        const articles = scrollBody.querySelectorAll('article[id]');
        let currentId = null;
        const offset = scrollBody.scrollTop + 90;
        articles.forEach((art) => {
          if (art.offsetTop <= offset) currentId = art.id;
        });
        if (currentId) {
          document.querySelectorAll('.toc-chapter-btn').forEach((b) => {
            b.classList.toggle('active', b.getAttribute('data-toc-target') === currentId);
          });
        }
      }
    });
  }

  document.getElementById('reader-bookmark-btn')?.addEventListener('click', () => {
    if (state.activeBookId) toggleBookmark(state.activeBookId);
  });

  document.getElementById('reader-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'reader-modal') closeBookReader();
  });
  document.getElementById('story-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'story-modal') closeStoryModal();
  });
  document.getElementById('bookmark-drawer')?.addEventListener('click', (e) => {
    if (e.target.id === 'bookmark-drawer') closeBookmarkDrawer();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (document.getElementById('reader-modal')?.classList.contains('open')) closeBookReader();
      if (document.getElementById('story-modal')?.classList.contains('open')) closeStoryModal();
      if (document.getElementById('bookmark-drawer')?.classList.contains('open')) closeBookmarkDrawer();
    }
  });

  const form = document.getElementById('reader-newsletter-form');
  const emailInput = document.getElementById('reader-email');
  const suggestInput = document.getElementById('book-suggestion');
  const errorEl = document.getElementById('form-error');
  const successEl = document.getElementById('form-success');

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = emailInput.value.trim();
      const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      if (!valid) {
        errorEl.textContent = 'Mohon masukkan alamat email yang valid agar rangkuman mingguan dapat terkirim.';
        errorEl.classList.remove('hidden');
        successEl.classList.add('hidden');
        emailInput.focus();
        return;
      }
      errorEl.classList.add('hidden');
      const sug = suggestInput.value.trim();
      successEl.textContent = sug
        ? `Terima kasih! Email Anda terdaftar, dan usulan buku "${sug}" telah dicatat ke antrean kurasi Jimmy.`
        : 'Terima kasih telah bergabung! Nantikan rangkuman buku pilihan setiap hari Minggu pagi.';
      successEl.classList.remove('hidden');
      form.reset();
      showToast('Berhasil bergabung ke Buletin Pembaca');
    });
  }

  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
  } else {
    document.querySelectorAll('.reveal').forEach((el) => el.classList.add('is-visible'));
  }
});

window.openBookReader = openBookReader;
window.closeBookReader = closeBookReader;
window.setReaderTheme = setReaderTheme;
window.setReaderTab = setReaderTab;
window.adjustReaderFont = adjustReaderFont;
window.toggleBookmark = toggleBookmark;
window.toggleChapterRead = toggleChapterRead;
window.jumpToChapter = jumpToChapter;
window.toggleMobileToc = toggleMobileToc;
window.copyQuoteByIndex = copyQuoteByIndex;
window.saveCurrentNote = saveCurrentNote;
window.openStoryModal = openStoryModal;
window.closeStoryModal = closeStoryModal;
window.openBookmarkDrawer = openBookmarkDrawer;
window.closeBookmarkDrawer = closeBookmarkDrawer;
window.stepTestimonial = stepTestimonial;
