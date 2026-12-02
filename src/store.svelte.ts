// src/store.svelte.ts
import { SUPPORTED_FORMATS, type BarcodeFormat, type Card } from "./types";
import { REGIONS, getDeterministicColor } from "./presets";

export type Theme = "system" | "light" | "dark";
export type ViewMode = "list" | "grid";

const VALID_FORMATS = new Set<string>(SUPPORTED_FORMATS.map((f) => f.value));

function safeGetItem(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(key);
  } catch (err) {
    console.warn(`Failed to read localStorage key "${key}"`, err);
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, value);
  } catch (err) {
    console.warn(`Failed to write localStorage key "${key}"`, err);
  }
}

function generateId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    // Fall back if crypto.randomUUID throws in unsecure contexts
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Normalizes legacy card formats, generates missing/duplicate IDs, fills missing colors,
 * validates barcode formats, and maps legacy brand names to their modern equivalents.
 */
export function migrateCards(rawCards: unknown): Card[] {
  if (!Array.isArray(rawCards)) return [];

  const allPresets = Object.values(REGIONS).flatMap((r) => r.brands);
  const seenIds = new Set<string>();

  return rawCards
    .filter((item): item is Record<string, unknown> => item !== null && typeof item === "object")
    .map((item) => {
      let storeName = String(item.store_name ?? item.name ?? "Unknown").trim() || "Unknown";

      const lower = storeName.toLowerCase();
      if (lower.includes("countdown")) {
        storeName = "Everyday Rewards";
      } else if (
        lower.includes("new world") ||
        lower.includes("pak'nsave") ||
        lower.includes("paknsave") ||
        lower.includes("four square")
      ) {
        storeName = "Club+";
      }

      const preset = allPresets.find(
        (b) => b.name.toLowerCase() === storeName.toLowerCase(),
      );

      const rawColor = typeof item.color === "string" ? item.color.trim() : "";
      const color =
        rawColor || preset?.color || getDeterministicColor(storeName);

      const rawFormat = typeof item.format === "string" ? item.format : "";
      const format: BarcodeFormat = VALID_FORMATS.has(rawFormat)
        ? (rawFormat as BarcodeFormat)
        : (preset?.format ?? "CODE128");

      const rawId = typeof item.id === "string" ? item.id.trim() : "";
      const id = rawId && !seenIds.has(rawId) ? rawId : generateId();
      seenIds.add(id);

      const cardName =
        item.card_name != null && String(item.card_name).trim()
          ? String(item.card_name).trim()
          : undefined;

      const customerNumber =
        item.customer_number != null && String(item.customer_number).trim()
          ? String(item.customer_number).trim()
          : undefined;

      const notes =
        item.notes != null && String(item.notes).trim()
          ? String(item.notes).trim()
          : undefined;

      return {
        id,
        store_name: storeName,
        card_name: cardName,
        barcode_number: String(item.barcode_number ?? ""),
        customer_number: customerNumber,
        notes,
        format,
        color,
      };
    });
}

// --- Theme Reactive State ---
function updateThemeDOM(isDark: boolean) {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", isDark);
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute("content", isDark ? "#0f172a" : "#f8fafc");
  }
}

function applyTheme(val: Theme) {
  if (typeof window === "undefined") return;
  safeSetItem("loyal_theme", val);

  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const isDark = val === "dark" || (val === "system" && prefersDark);

  updateThemeDOM(isDark);
}

const rawSavedTheme = safeGetItem("loyal_theme");
const savedTheme: Theme =
  rawSavedTheme === "light" || rawSavedTheme === "dark" || rawSavedTheme === "system"
    ? rawSavedTheme
    : "system";

let currentTheme = $state<Theme>(savedTheme);

if (typeof window !== "undefined") {
  applyTheme(savedTheme);

  window
    .matchMedia("(prefers-color-scheme: dark)")
    .addEventListener("change", (e) => {
      if (currentTheme === "system") {
        updateThemeDOM(e.matches);
      }
    });
}

export const themeStore = {
  get current() {
    return currentTheme;
  },
  set current(val: Theme) {
    currentTheme = val;
    applyTheme(val);
  },
};

// --- Region Reactive State ---
const detectedRegion = (
  (typeof navigator !== "undefined" && navigator.language?.split("-")[1]) ||
  "NZ"
).toUpperCase();

const initialRegion =
  safeGetItem("loyal_region") ||
  (detectedRegion === "AU" ? "AU" : "NZ");

let currentRegion = $state<string>(initialRegion);

export const regionStore = {
  get current() {
    return currentRegion;
  },
  set current(val: string) {
    currentRegion = val;
    safeSetItem("loyal_region", val);
  },
};

// --- Cards Reactive State ---
function loadInitialCards(): Card[] {
  if (typeof window === "undefined") return [];
  const stored = safeGetItem("cards");
  if (!stored) return [];
  try {
    const parsed = JSON.parse(stored);
    const migrated = migrateCards(parsed);
    // If migration assigned new IDs or modernized brands, persist the update
    safeSetItem("cards", JSON.stringify(migrated));
    return migrated;
  } catch (err) {
    console.error("Failed to parse stored cards", err);
    return [];
  }
}

let cardList = $state<Card[]>(loadInitialCards());

function saveCards() {
  safeSetItem("cards", JSON.stringify(cardList));
}

export const cardStore = {
  get items() {
    return cardList;
  },
  set items(value: Card[]) {
    cardList = value;
    saveCards();
  },
  add(card: Omit<Card, "id"> & { id?: string }): Card {
    const newCard: Card = {
      ...card,
      id: card.id || generateId(),
    };
    cardList.push(newCard);
    saveCards();
    return newCard;
  },
  update(id: string, updates: Partial<Card>) {
    const idx = cardList.findIndex((c) => c.id === id);
    if (idx !== -1) {
      cardList[idx] = { ...cardList[idx], ...updates };
      saveCards();
    }
  },
  remove(id: string) {
    cardList = cardList.filter((c) => c.id !== id);
    saveCards();
  },
  reorder(fromIndex: number, toIndex: number) {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      fromIndex >= cardList.length ||
      toIndex < 0 ||
      toIndex >= cardList.length
    ) {
      return;
    }
    const [moved] = cardList.splice(fromIndex, 1);
    cardList.splice(toIndex, 0, moved);
    saveCards();
  },
  replace(newCards: Card[]) {
    cardList = newCards;
    saveCards();
  },
  merge(incomingCards: Card[]): { added: number; skipped: number } {
    const existingBarcodes = new Set(
      cardList.map((c) => c.barcode_number.trim().toLowerCase()),
    );
    const existingIds = new Set(cardList.map((c) => c.id));
    let added = 0;
    let skipped = 0;

    for (const card of incomingCards) {
      const normalizedBarcode = card.barcode_number.trim().toLowerCase();
      if (normalizedBarcode && existingBarcodes.has(normalizedBarcode)) {
        skipped += 1;
        continue;
      }
      const id = existingIds.has(card.id) ? generateId() : card.id;
      existingIds.add(id);
      if (normalizedBarcode) {
        existingBarcodes.add(normalizedBarcode);
      }
      cardList.push({ ...card, id });
      added += 1;
    }

    if (added > 0) {
      saveCards();
    }
    return { added, skipped };
  },
  rehydrate() {
    if (typeof window === "undefined") return;
    const raw = safeGetItem("cards");
    if (!raw || raw === JSON.stringify(cardList)) return;
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        cardList = migrateCards(parsed);
      }
    } catch (e) {
      console.warn("Failed to rehydrate cards on wake", e);
    }
  },
};

// --- View Mode Reactive State ---
const rawViewMode = safeGetItem("loyal_view_mode");
const initialViewMode: ViewMode = rawViewMode === "grid" ? "grid" : "list";
let currentViewMode = $state<ViewMode>(initialViewMode);

export const viewModeStore = {
  get current() {
    return currentViewMode;
  },
  set current(val: ViewMode) {
    currentViewMode = val;
    safeSetItem("loyal_view_mode", val);
  },
};

// --- Last Backup Timestamp Reactive State ---
let lastBackupAt = $state<string | null>(safeGetItem("loyal_last_backup"));

export const lastBackupStore = {
  get current() {
    return lastBackupAt;
  },
  recordNow() {
    const iso = new Date().toISOString();
    lastBackupAt = iso;
    safeSetItem("loyal_last_backup", iso);
  },
};

// Request persistent storage so mobile browsers are less likely to evict localStorage
if (typeof navigator !== "undefined" && navigator.storage?.persist) {
  navigator.storage.persist().catch(() => {});
}
