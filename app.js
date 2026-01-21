/* Читацький трекер — збереження в localStorage */

const LS_KEY = "reading_tracker_books_v1";

const addBookForm = document.getElementById("addBookForm");
const bookTitle = document.getElementById("bookTitle");
const bookTotal = document.getElementById("bookTotal");
const booksList = document.getElementById("booksList");
const emptyState = document.getElementById("emptyState");
const search = document.getElementById("search");
const btnResetAll = document.getElementById("btnResetAll");
const btnExport = document.getElementById("btnExport");

const editDialog = document.getElementById("editDialog");
const editForm = document.getElementById("editForm");
const editBookName = document.getElementById("editBookName");
const pagesToAdd = document.getElementById("pagesToAdd");

const btnRemoveBook = document.getElementById("btnRemoveBook");
const btnSetExact = document.getElementById("btnSetExact");
const exactBox = document.getElementById("exactBox");
const pagesExact = document.getElementById("pagesExact");
const btnApplyExact = document.getElementById("btnApplyExact");

let books = loadBooks();
let activeBookId = null;

render();

addBookForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = bookTitle.value.trim();
  const total = Number(bookTotal.value);

  if (!title || !Number.isFinite(total) || total <= 0) return;

  books.unshift({
    id: crypto.randomUUID(),
    title,
    totalPages: total,
    readPages: 0,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });

  saveBooks();
  addBookForm.reset();
  bookTitle.focus();
  render();
});

search.addEventListener("input", render);

btnResetAll.addEventListener("click", () => {
  const ok = confirm("Скинути всі книги та прогрес? Це не можна буде відмінити.");
  if (!ok) return;
  books = [];
  saveBooks();
  render();
});

btnExport.addEventListener("click", () => {
  const data = {
    exportedAt: new Date().toISOString(),
    books,
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "reading-tracker-export.json";
  a.click();
  URL.revokeObjectURL(url);
});

editForm.addEventListener("submit", (e) => {
  // коли натискаємо "Додати" в діалозі
  // submit спрацює, але нам важливо тільки якщо value="ok"
  e.preventDefault();
});

editDialog.addEventListener("close", () => {
  // якщо натиснули OK (Додати)
  if (editDialog.returnValue === "ok") {
    const add = Number(pagesToAdd.value);
    if (!Number.isFinite(add) || add <= 0) return;

    const b = books.find(x => x.id === activeBookId);
    if (!b) return;

    b.readPages = clamp(b.readPages + add, 0, b.totalPages);
    b.updatedAt = Date.now();
    saveBooks();
    render();
  }

  // очистити стан
  pagesToAdd.value = "";
  exactBox.classList.add("hidden");
  pagesExact.value = "";
  activeBookId = null;
});

btnRemoveBook.addEventListener("click", () => {
  if (!activeBookId) return;
  const b = books.find(x => x.id === activeBookId);
  if (!b) return;

  const ok = confirm(`Видалити книгу "${b.title}"?`);
  if (!ok) return;

  books = books.filter(x => x.id !== activeBookId);
  saveBooks();
  editDialog.close();
  render();
});

btnSetExact.addEventListener("click", () => {
  exactBox.classList.toggle("hidden");
  const b = books.find(x => x.id === activeBookId);
  if (b) pagesExact.value = b.readPages;
});

btnApplyExact.addEventListener("click", () => {
  const b = books.find(x => x.id === activeBookId);
  if (!b) return;

  const exact = Number(pagesExact.value);
  if (!Number.isFinite(exact)) return;

  b.readPages = clamp(exact, 0, b.totalPages);
  b.updatedAt = Date.now();
  saveBooks();
  render();
  editDialog.close();
});

function openEdit(id){
  const b = books.find(x => x.id === id);
  if (!b) return;
  activeBookId = id;
  editBookName.textContent = `${b.title} • ${b.readPages}/${b.totalPages} стор.`;
  pagesToAdd.value = "";
  editDialog.showModal();
  pagesToAdd.focus();
}

function render(){
  const q = search.value.trim().toLowerCase();
  const filtered = q
    ? books.filter(b => b.title.toLowerCase().includes(q))
    : books;

  booksList.innerHTML = "";

  if (filtered.length === 0){
    emptyState.classList.toggle("hidden", books.length !== 0);
    if (books.length !== 0){
      // є книги, але пошук нічого не знайшов
      booksList.innerHTML = `<div class="empty">
        <div class="emptyIcon">🔎</div>
        <div>
          <h3>Нічого не знайдено</h3>
          <p>Спробуй іншу назву або прибери пошук.</p>
        </div>
      </div>`;
    }
    return;
  }

  emptyState.classList.add("hidden");

  for (const b of filtered){
    const pct = b.totalPages ? Math.round((b.readPages / b.totalPages) * 100) : 0;
    const left = Math.max(0, b.totalPages - b.readPages);

    const el = document.createElement("div");
    el.className = "book";
    el.innerHTML = `
      <div class="bookTop">
        <div>
          <div class="bookTitle">${escapeHtml(b.title)}</div>
          <div class="bookMeta">Всього: ${b.totalPages} • Прочитано: ${b.readPages} • Лишилось: ${left}</div>
        </div>
        <button class="btn ghost" title="Оновити прогрес">✏️</button>
      </div>

      <div class="progressBar" aria-label="Прогрес читання">
        <div class="progressFill" style="width:${clamp(pct,0,100)}%"></div>
      </div>

      <div class="bookBottom">
        <div class="pill">${pct}% прочитано</div>
        <div class="muted">${formatDate(b.updatedAt)}</div>
      </div>
    `;

    el.querySelector("button").addEventListener("click", () => openEdit(b.id));
    booksList.appendChild(el);
  }
}

function loadBooks(){
  try{
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeBook).filter(Boolean);
  }catch{
    return [];
  }
}

function saveBooks(){
  localStorage.setItem(LS_KEY, JSON.stringify(books));
}

function sanitizeBook(b){
  if (!b || typeof b !== "object") return null;
  const id = String(b.id || "");
  const title = String(b.title || "").slice(0,80);
  const totalPages = Number(b.totalPages);
  const readPages = Number(b.readPages);
  const createdAt = Number(b.createdAt || Date.now());
  const updatedAt = Number(b.updatedAt || Date.now());
  if (!id || !title) return null;
  if (!Number.isFinite(totalPages) || totalPages <= 0) return null;
  const safeRead = Number.isFinite(readPages) ? clamp(readPages, 0, totalPages) : 0;
  return { id, title, totalPages, readPages: safeRead, createdAt, updatedAt };
}

function clamp(n, min, max){ return Math.max(min, Math.min(max, n)); }

function formatDate(ms){
  try{
    const d = new Date(ms);
    return d.toLocaleDateString("uk-UA", { day:"2-digit", month:"short", year:"numeric" });
  }catch{
    return "";
  }
}

function escapeHtml(str){
  return str
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;")
    .replaceAll("'","&#039;");
}

// PWA service worker
if ("serviceWorker" in navigator){
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
