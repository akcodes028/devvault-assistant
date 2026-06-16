const savedItemsStorageKey = "devvault.savedItems";
const favoriteItemsStorageKey = "devvault.favoriteItems";
const googleScriptUrl = window.DevVaultConfig.googleScriptUrl.trim();
const savedItems = loadSavedItems();
const favoriteItemIds = loadFavoriteItemIds();
const vaultItems = [];
let searchEngine = window.DevVaultSearch.createDevVaultSearch(vaultItems);

const typeMeta = {
  command: { label: "Command", icon: "terminal" },
  snippet: { label: "Snippet", icon: "code-2" },
  note: { label: "Note", icon: "sticky-note" },
  link: { label: "Link", icon: "link" },
  prompt: { label: "Prompt", icon: "bot" },
  todo: { label: "Todo", icon: "check-square" },
};

const searchForm = document.querySelector("#search-form");
const searchInput = document.querySelector("#search-input");
const greetingTitle = document.querySelector("#greeting-title");
const newItemButton = document.querySelector("#new-item-button");
const assistantResponse = document.querySelector("#assistant-response");
const searchSuggestions = document.querySelector("#search-suggestions");
const quickActions = document.querySelector("#quick-actions");
const recentList = document.querySelector("#recent-list");
const syncStatusText = document.querySelector("#sync-status-text");
const vaultStatusTitle = document.querySelector("#vault-status-title");
const viewLibraryButton = document.querySelector("#view-library-button");
const libraryList = document.querySelector("#library-list");
const categoryFilters = document.querySelector("#category-filters");
const quickAddForm = document.querySelector("#quick-add-form");
const formTitle = document.querySelector("#form-title");
const formSubtitle = document.querySelector("#form-subtitle");
const quickAddSubmit = document.querySelector("#quick-add-submit");
const cancelEditButton = document.querySelector("#cancel-edit-button");
const selectedTypeLabel = document.querySelector("#selected-type-label");
const toastRegion = document.querySelector("#toast-region");
const countElements = {
  todo: document.querySelector("#todo-count"),
  command: document.querySelector("#command-count"),
  snippet: document.querySelector("#snippet-count"),
};

let selectedAddType = "command";
let activeLibraryCategory = "all";
let editingItemId = null;

const starterActions = [
  { label: "Pending todos", query: "pending todo", icon: "list-checks" },
  { label: "Deploy notes", query: "deploy vercel docker", icon: "rocket" },
  { label: "Auth helpers", query: "jwt auth middleware", icon: "key-round" },
  { label: "Git commands", query: "git command", icon: "git-branch" },
];

function renderItemCard(item, compact = false) {
  const meta = typeMeta[item.type];
  const tags = item.tags.map((tag) => `<span class="tag">${tag}</span>`).join("");
  const favoriteIcon = isFavorite(item.id) ? "star" : "star";
  const favoriteLabel = isFavorite(item.id) ? "Unfavorite" : "Favorite";
  const codeBlock =
    item.type === "snippet"
      ? `<pre><code class="language-${item.language || "javascript"}">${escapeHtml(item.content)}</code></pre>`
      : "";
  const mainContent =
    item.type === "snippet"
      ? codeBlock
      : `<p class="mt-2 break-words text-sm leading-6 text-slate-300">${escapeHtml(item.content)}</p>`;

  return `
    <article class="result-card ${isFavorite(item.id) ? "favorite-card" : ""}" data-item-id="${escapeAttribute(item.id)}">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <div class="type-label">
            <i data-lucide="${meta.icon}" class="h-4 w-4"></i>
            ${meta.label}
          </div>
          <h3 class="mt-2 break-words text-base font-semibold text-slate-50">${escapeHtml(item.title)}</h3>
        </div>
        <div class="card-actions">
          <button class="icon-button favorite-button ${isFavorite(item.id) ? "active" : ""}" data-item-id="${escapeAttribute(item.id)}" aria-label="${favoriteLabel} ${meta.label}">
            <i data-lucide="${favoriteIcon}" class="h-4 w-4"></i>
          </button>
          <button class="icon-button copy-button" data-copy="${escapeAttribute(item.content)}" aria-label="Copy ${meta.label}">
            <i data-lucide="copy" class="h-4 w-4"></i>
          </button>
          ${
            compact
              ? ""
              : `<button class="icon-button edit-button" data-item-id="${escapeAttribute(item.id)}" aria-label="Edit ${meta.label}">
                  <i data-lucide="pencil" class="h-4 w-4"></i>
                </button>
                <button class="icon-button delete-button" data-item-id="${escapeAttribute(item.id)}" aria-label="Delete ${meta.label}">
                  <i data-lucide="trash-2" class="h-4 w-4"></i>
                </button>`
          }
        </div>
      </div>
      ${mainContent}
      ${item.description ? `<p class="mt-2 text-sm text-slate-400">${escapeHtml(item.description)}</p>` : ""}
      ${compact ? "" : `<div class="mt-3 flex flex-wrap gap-2">${tags}</div>`}
    </article>
  `;
}

function renderAssistantResult(result, query) {
  const item = result.item;
  const related = searchEngine.getRelated(item);
  const intentLabel = result.intent ? typeMeta[result.intent].label : "Universal";

  assistantResponse.innerHTML = `
    <div class="rounded-lg bg-cyan-400 px-4 py-3 text-sm font-semibold text-slate-950">${escapeHtml(query)}</div>
    <div class="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-400">
      <span class="rounded-full bg-slate-900 px-2.5 py-1">Intent: ${escapeHtml(intentLabel)}</span>
      <span class="rounded-full bg-slate-900 px-2.5 py-1">Score: ${result.score}</span>
    </div>
    ${renderItemCard(item)}
    ${
      related.length
        ? `<div class="space-y-2">
            <p class="text-sm font-semibold text-slate-400">Related</p>
            ${related.map((relatedItem) => renderItemCard(relatedItem, true)).join("")}
          </div>`
        : ""
    }
  `;
  refreshIconsAndCode();
}

function renderEmptyResult(query) {
  assistantResponse.innerHTML = `
    <div class="rounded-lg bg-cyan-400 px-4 py-3 text-sm font-semibold text-slate-950">${escapeHtml(query)}</div>
    <article class="rounded-lg border border-slate-800 bg-slate-900 p-4">
      <div class="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-300">
        <i data-lucide="search-x" class="h-4 w-4"></i>
        No match
      </div>
      <p class="text-sm leading-6 text-slate-300">Try another keyword or add this item to your vault.</p>
      <button type="button" class="empty-action" data-prefill="${escapeAttribute(query)}">
        <i data-lucide="plus-circle" class="h-4 w-4"></i>
        Save this as a task
      </button>
    </article>
  `;
  refreshIconsAndCode();
}

function renderLibrary(category = "all") {
  activeLibraryCategory = category;
  const items = category === "all" ? vaultItems : vaultItems.filter((item) => item.type === category);
  libraryList.innerHTML = items.length
    ? items.map((item) => renderItemCard(item)).join("")
    : `<article class="empty-card">No items yet.</article>`;
  refreshIconsAndCode();
}

function setActiveTab(tabId) {
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.classList.toggle("hidden", panel.id !== tabId);
  });

  document.querySelectorAll(".nav-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.tab === tabId);
  });
}

function activateLibraryCategory(category) {
  document.querySelectorAll(".category-pill").forEach((pill) => {
    pill.classList.toggle("active", pill.dataset.category === category);
  });

  renderLibrary(category);
  setActiveTab("library-tab");
}

function setAddType(type) {
  selectedAddType = type;
  selectedTypeLabel.textContent = typeMeta[type].label;

  document.querySelectorAll(".add-type-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.type === type);
  });

  document.querySelector("#selected-type-icon").setAttribute("data-lucide", typeMeta[type].icon);
  refreshIconsAndCode();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttribute(value) {
  return escapeHtml(value).replaceAll("\n", "&#10;");
}

function refreshIconsAndCode() {
  lucide.createIcons();
  Prism.highlightAll();
}

function renderDashboard() {
  const counts = getTypeCounts();
  const total = vaultItems.length;
  const favorites = vaultItems.filter((item) => isFavorite(item.id)).length;

  Object.entries(countElements).forEach(([type, element]) => {
    element.textContent = counts[type] || 0;
  });

  vaultStatusTitle.textContent = total
    ? `${total} saved items ready${favorites ? `, ${favorites} pinned` : ""}`
    : "Your vault is ready for the first item";

  renderQuickActions();
  renderRecentItems();
}

function getTypeCounts() {
  return vaultItems.reduce((counts, item) => {
    counts[item.type] = (counts[item.type] || 0) + 1;
    return counts;
  }, {});
}

function renderQuickActions() {
  quickActions.innerHTML = starterActions
    .map(
      (action) => `
        <button type="button" class="quick-action" data-query="${escapeAttribute(action.query)}">
          <i data-lucide="${action.icon}" class="h-4 w-4"></i>
          ${escapeHtml(action.label)}
        </button>
      `
    )
    .join("");
}

function renderRecentItems() {
  const recentItems = [...vaultItems]
    .sort((a, b) => Number(isFavorite(b.id)) - Number(isFavorite(a.id)))
    .slice(0, 4);

  recentList.innerHTML = recentItems.length
    ? recentItems
        .map((item) => {
          const meta = typeMeta[item.type];

          return `
            <button type="button" class="recent-item" data-query="${escapeAttribute(item.title)}">
              <span class="recent-icon"><i data-lucide="${meta.icon}" class="h-4 w-4"></i></span>
              <span class="recent-copy">
                <span class="recent-title">${escapeHtml(item.title)}</span>
                <span class="recent-meta">${escapeHtml(meta.label)} / ${escapeHtml(item.tags.slice(0, 2).join(", ") || "No tags")}</span>
              </span>
              <i data-lucide="chevron-right" class="h-4 w-4 text-slate-400"></i>
            </button>
          `;
        })
        .join("")
    : `<article class="empty-card">Add your first task, command, note, or link.</article>`;

  refreshIconsAndCode();
}

function setSyncStatus(status) {
  const labels = {
    loading: "Syncing",
    ready: "Sheet ready",
    local: "Local mode",
    saved: "Saved",
  };

  syncStatusText.textContent = labels[status] || "Ready";
  syncStatusText.closest(".sync-badge").dataset.status = status;
}

function showToast({ title, message, type = "success" }) {
  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <div class="toast-icon">
      <i data-lucide="${type === "error" ? "circle-alert" : type === "loading" ? "loader-circle" : "check-circle"}" class="h-5 w-5"></i>
    </div>
    <div class="min-w-0">
      <div class="toast-title">${escapeHtml(title)}</div>
      <div class="toast-message">${escapeHtml(message)}</div>
    </div>
  `;

  toastRegion.appendChild(toast);
  refreshIconsAndCode();

  window.setTimeout(() => {
    toast.classList.add("toast-hiding");
    window.setTimeout(() => toast.remove(), 220);
  }, type === "loading" ? 1800 : 3600);

  return toast;
}

function replaceToast(toast, payload) {
  if (toast && toast.isConnected) {
    toast.remove();
  }

  showToast(payload);
}

function runSearch(query) {
  const trimmedQuery = query.trim();

  if (!trimmedQuery) return;

  hideSuggestions();
  searchInput.value = trimmedQuery;

  const [match] = searchEngine.search(trimmedQuery);

  if (match) {
    renderAssistantResult(match, trimmedQuery);
    showToast({
      title: "Found match",
      message: `${match.item.title} is ready to use.`,
      type: "success",
    });
  } else {
    renderEmptyResult(trimmedQuery);
  }
}

function getSuggestionItems(query) {
  const trimmedQuery = query.trim();

  if (trimmedQuery.length < 2) {
    return vaultItems.slice(0, 4).map((item) => ({
      item,
      score: 0,
      intent: item.type,
    }));
  }

  return searchEngine.search(trimmedQuery).slice(0, 5);
}

function renderSuggestions(query) {
  const suggestions = getSuggestionItems(query);

  if (!suggestions.length) {
    hideSuggestions();
    return;
  }

  searchSuggestions.innerHTML = suggestions
    .map(({ item }) => {
      const meta = typeMeta[item.type];
      return `
        <button type="button" class="suggestion-item" data-query="${escapeAttribute(item.title)}">
          <span class="suggestion-icon"><i data-lucide="${meta.icon}" class="h-4 w-4"></i></span>
          <span class="suggestion-copy">
            <span class="suggestion-title">${escapeHtml(item.title)}</span>
            <span class="suggestion-meta">${escapeHtml(meta.label)} &middot; ${escapeHtml(item.tags.slice(0, 3).join(", ") || "No tags")}</span>
          </span>
        </button>
      `;
    })
    .join("");

  searchSuggestions.classList.remove("hidden");
  refreshIconsAndCode();
}

function hideSuggestions() {
  searchSuggestions.classList.add("hidden");
  searchSuggestions.innerHTML = "";
}

function loadSavedItems() {
  try {
    const savedJson = localStorage.getItem(savedItemsStorageKey);
    const saved = savedJson ? JSON.parse(savedJson) : [];

    return Array.isArray(saved) ? saved.filter(isValidSavedItem) : [];
  } catch (error) {
    console.warn("Could not load saved DevVault items.", error);
    return [];
  }
}

function saveItemsToStorage() {
  localStorage.setItem(savedItemsStorageKey, JSON.stringify(savedItems));
}

function loadFavoriteItemIds() {
  try {
    const favoriteJson = localStorage.getItem(favoriteItemsStorageKey);
    const favorites = favoriteJson ? JSON.parse(favoriteJson) : [];

    return Array.isArray(favorites) ? new Set(favorites) : new Set();
  } catch (error) {
    console.warn("Could not load favorite DevVault items.", error);
    return new Set();
  }
}

function saveFavoriteItemIds() {
  localStorage.setItem(favoriteItemsStorageKey, JSON.stringify(Array.from(favoriteItemIds)));
}

function isFavorite(itemId) {
  return favoriteItemIds.has(itemId);
}

function toggleFavorite(itemId) {
  if (favoriteItemIds.has(itemId)) {
    favoriteItemIds.delete(itemId);
  } else {
    favoriteItemIds.add(itemId);
  }

  saveFavoriteItemIds();
  refreshVisibleViews();
  showToast({
    title: favoriteItemIds.has(itemId) ? "Pinned" : "Unpinned",
    message: favoriteItemIds.has(itemId) ? "This item will stay near the top." : "This item is back in normal order.",
    type: "success",
  });
}

function isValidSavedItem(item) {
  return (
    item &&
    typeof item.id === "string" &&
    typeof item.type === "string" &&
    typeof item.title === "string" &&
    typeof item.content === "string" &&
    Array.isArray(item.tags)
  );
}

function removeSavedItem(itemId) {
  const itemIndex = savedItems.findIndex((item) => item.id === itemId);

  if (itemIndex === -1) return;

  savedItems.splice(itemIndex, 1);
  saveItemsToStorage();
}

function findVaultItem(itemId) {
  return vaultItems.find((item) => item.id === itemId);
}

function upsertSavedItem(item) {
  const savedIndex = savedItems.findIndex((savedItem) => savedItem.id === item.id);

  if (savedIndex === -1) {
    savedItems.unshift(item);
  } else {
    savedItems[savedIndex] = item;
  }

  saveItemsToStorage();
}

function removeVaultItem(itemId) {
  const itemIndex = vaultItems.findIndex((item) => item.id === itemId);

  if (itemIndex !== -1) {
    vaultItems.splice(itemIndex, 1);
  }

  removeSavedItem(itemId);
  favoriteItemIds.delete(itemId);
  saveFavoriteItemIds();
  refreshSearchIndex();
  refreshVisibleViews();
}

function refreshVisibleViews() {
  renderDashboard();
  renderLibrary(activeLibraryCategory);
  refreshIconsAndCode();
}

async function deleteVaultItem(item) {
  const shouldDelete = window.confirm(`Delete "${item.title}" from DevVault?`);

  if (!shouldDelete) return;

  removeVaultItem(item.id);
  const deletingToast = showToast({
    title: "Deleting item",
    message: "Removing it from your workspace and sheet.",
    type: "loading",
  });
  const syncResult = await deleteItemFromSheet(item);

  replaceToast(deletingToast, {
    title: syncResult.ok ? "Deleted" : "Deleted locally",
    message: syncResult.ok ? "The item was removed from the sheet." : "The item is gone here; sheet sync did not finish.",
    type: syncResult.ok ? "success" : "error",
  });
}

function normalizeTags(value) {
  return String(value || "")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function createSavedItem(formData) {
  const id = Date.now().toString();

  return {
    id: `saved-${id}`,
    sourceId: id,
    type: selectedAddType,
    title: formData.title,
    content: formData.content,
    description: "Saved from Quick Add.",
    tags: formData.tags,
    raw: {
      title: formData.title,
      content: formData.content,
      tags: formData.tags.join(","),
    },
  };
}

function updateItemFromForm(item, formData) {
  item.type = selectedAddType;
  item.title = formData.title;
  item.content = formData.content;
  item.tags = formData.tags;
  item.description = item.type === "command" ? formData.title : "Updated from DevVault.";
  item.raw = {
    ...item.raw,
    title: formData.title,
    content: formData.content,
    tags: formData.tags.join(","),
  };

  return item;
}

function createSheetRecord(item) {
  const records = {
    link: {
      id: item.sourceId,
      title: item.title,
      url: item.content,
      tags: item.tags,
    },
    note: {
      id: item.sourceId,
      title: item.title,
      content: item.content,
      tags: item.tags,
    },
    todo: {
      id: item.sourceId,
      task: item.title,
      status: "pending",
      priority: "medium",
      tags: item.tags,
    },
    prompt: {
      id: item.sourceId,
      title: item.title,
      prompt: item.content,
      tags: item.tags,
    },
    snippet: {
      id: item.sourceId,
      title: item.title,
      code: item.content,
      language: "javascript",
      tags: item.tags,
    },
    command: {
      id: item.sourceId,
      command: item.content,
      description: item.title,
      tags: item.tags,
    },
  };

  return records[item.type];
}

function getSheetType(type) {
  return `${type}s`;
}

async function syncItemToSheet(item) {
  return syncSheetAction("create", item);
}

async function updateItemInSheet(item) {
  return syncSheetAction("update", item);
}

async function deleteItemFromSheet(item) {
  return syncSheetAction("delete", item);
}

async function moveItemInSheet(item, previousType) {
  const oldItem = {
    ...item,
    type: previousType,
  };

  await deleteItemFromSheet(oldItem);
  return syncItemToSheet(item);
}

async function syncSheetAction(action, item) {
  if (!googleScriptUrl) {
    return {
      ok: false,
      skipped: true,
      message: "Google Apps Script URL is not configured.",
    };
  }

  try {
    await fetch(googleScriptUrl, {
      method: "POST",
      mode: "no-cors",
      headers: {
        "Content-Type": "text/plain;charset=utf-8",
      },
      body: JSON.stringify({
        action,
        type: getSheetType(item.type),
        id: item.sourceId,
        record: createSheetRecord(item),
      }),
    });

    return {
      ok: true,
    };
  } catch (error) {
    console.warn("Could not sync item to Google Sheets.", error);

    return {
      ok: false,
      message: "Google Sheets sync failed.",
    };
  }
}

function refreshSearchIndex() {
  searchEngine = window.DevVaultSearch.createDevVaultSearch(vaultItems);
}

function setVaultItems(sheetItems = []) {
  vaultItems.splice(0, vaultItems.length, ...sheetItems, ...savedItems);
  refreshSearchIndex();
  renderDashboard();

  if (document.activeElement === searchInput || searchInput.value.trim()) {
    renderSuggestions(searchInput.value);
  }
}

function openAddWithPrefill(title) {
  resetFormMode();
  setAddType("todo");
  quickAddForm.elements.title.value = title;
  quickAddForm.elements.content.value = title;
  quickAddForm.elements.tags.value = "task";
  setActiveTab("add-tab");
  quickAddForm.elements.content.focus();
}

function openCreateMode(type = "command") {
  resetFormMode();
  setAddType(type);
  quickAddForm.reset();
  setActiveTab("add-tab");
  quickAddForm.elements.title.focus();
}

function openEditMode(itemId) {
  const item = findVaultItem(itemId);

  if (!item) return;

  editingItemId = item.id;
  setAddType(item.type);
  formTitle.textContent = `Edit ${typeMeta[item.type].label}`;
  formSubtitle.textContent = "Update it once, then keep using it everywhere.";
  quickAddSubmit.innerHTML = '<i data-lucide="save" class="h-5 w-5"></i> Update Item';
  cancelEditButton.classList.remove("hidden");
  quickAddForm.elements.title.value = item.title;
  quickAddForm.elements.content.value = item.content;
  quickAddForm.elements.tags.value = item.tags.join(", ");
  setActiveTab("add-tab");
  refreshIconsAndCode();
  quickAddForm.elements.title.focus();
}

function resetFormMode() {
  editingItemId = null;
  formTitle.textContent = "Quick Add";
  formSubtitle.textContent = "Capture useful developer knowledge before it disappears.";
  quickAddSubmit.innerHTML = '<i data-lucide="plus" class="h-5 w-5"></i> Save Item';
  cancelEditButton.classList.add("hidden");
  refreshIconsAndCode();
}

function setGreeting() {
  const hour = new Date().getHours();
  const label = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";

  greetingTitle.textContent = `Good ${label}, builder`;
}

function loadSheetItems() {
  if (!googleScriptUrl) {
    return Promise.resolve([]);
  }

  return new Promise((resolve) => {
    const callbackName = `devvaultSheetData${Date.now()}`;
    const script = document.createElement("script");
    const separator = googleScriptUrl.includes("?") ? "&" : "?";
    const timeoutId = setTimeout(() => {
      cleanup();
      resolve([]);
    }, 8000);

    function cleanup() {
      clearTimeout(timeoutId);
      script.remove();
      delete window[callbackName];
    }

    window[callbackName] = (response) => {
      cleanup();
      resolve(response && response.ok ? window.DevVaultData.normalizeVaultData(response.data) : []);
    };

    script.onerror = () => {
      cleanup();
      resolve([]);
    };

    script.src = `${googleScriptUrl}${separator}action=getAllJsonp&callback=${callbackName}`;
    document.body.appendChild(script);
  });
}

function renderSavedMessage(item, syncResult) {
  const syncText =
    syncResult && syncResult.ok
      ? "It was also sent to your Google Sheet."
      : "It is saved in this browser. Add your Apps Script web app URL in src/config.js to sync it to Google Sheets.";

  assistantResponse.innerHTML = `
    <article class="rounded-lg border border-slate-800 bg-slate-900 p-4">
      <div class="mb-2 flex items-center gap-2 text-sm font-semibold text-cyan-300">
        <i data-lucide="check-circle" class="h-4 w-4"></i>
        Saved
      </div>
      <p class="text-sm leading-6 text-slate-300">Your ${escapeHtml(typeMeta[item.type].label.toLowerCase())} is now in the library and search index. ${escapeHtml(syncText)}</p>
    </article>
    ${renderItemCard(item)}
  `;
  refreshIconsAndCode();
}

document.querySelectorAll(".nav-button").forEach((button) => {
  button.addEventListener("click", () => setActiveTab(button.dataset.tab));
});

newItemButton.addEventListener("click", () => openCreateMode("command"));

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  runSearch(searchInput.value);
});

searchInput.addEventListener("input", () => {
  renderSuggestions(searchInput.value);
});

searchInput.addEventListener("focus", () => {
  renderSuggestions(searchInput.value);
});

searchSuggestions.addEventListener("click", (event) => {
  const button = event.target.closest(".suggestion-item");

  if (!button) return;

  runSearch(button.dataset.query);
});

document.addEventListener("click", (event) => {
  if (event.target.closest("#search-form")) return;

  hideSuggestions();
});

quickActions.addEventListener("click", (event) => {
  const button = event.target.closest(".quick-action");

  if (!button) return;

  runSearch(button.dataset.query);
});

recentList.addEventListener("click", (event) => {
  const button = event.target.closest(".recent-item");

  if (!button) return;

  runSearch(button.dataset.query);
});

document.querySelectorAll(".stat-card").forEach((button) => {
  button.addEventListener("click", () => activateLibraryCategory(button.dataset.statCategory));
});

viewLibraryButton.addEventListener("click", () => activateLibraryCategory("all"));

categoryFilters.addEventListener("click", (event) => {
  const button = event.target.closest(".category-pill");
  if (!button) return;

  activateLibraryCategory(button.dataset.category);
});

document.querySelectorAll(".add-type-button").forEach((button) => {
  button.addEventListener("click", () => setAddType(button.dataset.type));
});

document.body.addEventListener("click", async (event) => {
  const button = event.target.closest(".copy-button");
  if (!button) return;

  await copyToClipboard(button.dataset.copy);
  button.innerHTML = '<i data-lucide="check" class="h-4 w-4"></i>';
  refreshIconsAndCode();
  setTimeout(() => {
    button.innerHTML = '<i data-lucide="copy" class="h-4 w-4"></i>';
    refreshIconsAndCode();
  }, 900);
});

document.body.addEventListener("click", (event) => {
  const button = event.target.closest(".empty-action");

  if (!button) return;

  openAddWithPrefill(button.dataset.prefill);
  showToast({
    title: "Draft created",
    message: "Review it, add tags, then save to your sheet.",
    type: "success",
  });
});

document.body.addEventListener("click", (event) => {
  const favoriteButton = event.target.closest(".favorite-button");
  const editButton = event.target.closest(".edit-button");
  const deleteButton = event.target.closest(".delete-button");

  if (favoriteButton) {
    toggleFavorite(favoriteButton.dataset.itemId);
    return;
  }

  if (editButton) {
    openEditMode(editButton.dataset.itemId);
    return;
  }

  if (deleteButton) {
    const item = findVaultItem(deleteButton.dataset.itemId);

    if (!item) return;

    deleteVaultItem(item);
  }
});

cancelEditButton.addEventListener("click", () => {
  quickAddForm.reset();
  resetFormMode();
  setAddType("command");
});

async function copyToClipboard(value) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(value);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  textarea.remove();
}

quickAddForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const titleInput = quickAddForm.elements.title;
  const contentInput = quickAddForm.elements.content;
  const tagsInput = quickAddForm.elements.tags;
  const formData = {
    title: titleInput.value.trim(),
    content: contentInput.value.trim(),
    tags: normalizeTags(tagsInput.value),
  };

  if (!formData.title || !formData.content) {
    showToast({
      title: "Missing details",
      message: "Add a title and content before saving.",
      type: "error",
    });
    assistantResponse.innerHTML = `
      <article class="rounded-lg border border-slate-800 bg-slate-900 p-4">
        <div class="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-300">
          <i data-lucide="circle-alert" class="h-4 w-4"></i>
          Add title and content
        </div>
        <p class="text-sm leading-6 text-slate-300">Both fields are needed before saving an item.</p>
      </article>
    `;
    setActiveTab("assistant-tab");
    refreshIconsAndCode();
    return;
  }

  if (editingItemId) {
    const item = findVaultItem(editingItemId);

    if (!item) return;

    const previousType = item.type;
    updateItemFromForm(item, formData);
    upsertSavedItem(item);
    refreshSearchIndex();
    refreshVisibleViews();
    quickAddForm.reset();
    resetFormMode();
    const updatingToast = showToast({
      title: "Updating item",
      message: "Saving changes to your sheet.",
      type: "loading",
    });
    const syncResult =
      previousType === item.type
        ? await updateItemInSheet(item)
        : await moveItemInSheet(item, previousType);

    if (syncResult.ok) {
      removeSavedItem(item.id);
    }

    replaceToast(updatingToast, {
      title: syncResult.ok ? "Updated" : "Updated locally",
      message: syncResult.ok ? "Your sheet and app are refreshed." : "The app is updated; sheet sync did not finish.",
      type: syncResult.ok ? "success" : "error",
    });
    renderSavedMessage(item, syncResult);
    setActiveTab("assistant-tab");
    return;
  }

  const item = createSavedItem(formData);
  vaultItems.unshift(item);
  savedItems.unshift(item);
  saveItemsToStorage();
  refreshSearchIndex();
  renderDashboard();
  renderLibrary(activeLibraryCategory);
  quickAddForm.reset();
  resetFormMode();
  const savingToast = showToast({
    title: "Saving item",
    message: "Sending it to your Google Sheet.",
    type: "loading",
  });
  const syncResult = await syncItemToSheet(item);

  if (syncResult.ok) {
    removeSavedItem(item.id);
    setSyncStatus("saved");
    replaceToast(savingToast, {
      title: "Saved to sheet",
      message: `${typeMeta[item.type].label} is ready in search and Library.`,
      type: "success",
    });
  } else {
    replaceToast(savingToast, {
      title: "Saved locally",
      message: "Sheet sync did not finish, but the item is still searchable here.",
      type: "error",
    });
  }

  renderSavedMessage(item, syncResult);
  renderDashboard();
  setActiveTab("assistant-tab");
});

async function initApp() {
  setGreeting();
  setSyncStatus(googleScriptUrl ? "loading" : "local");
  const sheetItems = await loadSheetItems();
  setVaultItems(sheetItems.length ? sheetItems : window.DevVaultData.allRecords);
  setSyncStatus(sheetItems.length ? "ready" : "local");
  renderLibrary();
  setAddType(selectedAddType);
  refreshIconsAndCode();
}

initApp();
