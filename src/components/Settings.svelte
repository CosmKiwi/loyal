<!-- src/components/Settings.svelte -->
<script lang="ts">
  import {
    Download,
    Upload,
    Globe,
    Moon,
    AlertCircle,
    CheckCircle2,
  } from "@lucide/svelte";
  import BottomSheet from "./BottomSheet.svelte";
  import {
    cardStore,
    regionStore,
    themeStore,
    lastBackupStore,
    migrateCards,
  } from "../store";
  import { REGIONS } from "../presets";
  import type { Card } from "../types";

  let { onclose } = $props<{
    onclose: () => void;
  }>();

  const version = __APP_VERSION__;

  let fileInput = $state<HTMLInputElement | null>(null);
  let pendingRestore = $state<Card[] | null>(null);
  let statusMessage = $state("");
  let statusType = $state<"success" | "error">("success");

  let lastBackupLabel = $derived.by(() => {
    const raw = lastBackupStore.current;
    if (!raw) return "Never";
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return "Never";
    const today = new Date();
    const diffDays = Math.floor(
      (today.setHours(0, 0, 0, 0) - new Date(parsed).setHours(0, 0, 0, 0)) /
        86_400_000,
    );
    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    return parsed.toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  });

  function backupCards() {
    const date = new Date().toISOString().split("T")[0];
    const blob = new Blob([JSON.stringify(cardStore.items, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);

    const dl = document.createElement("a");
    dl.setAttribute("href", url);
    dl.setAttribute("download", `loyal_backup_${date}.json`);
    document.body.appendChild(dl);
    dl.click();
    document.body.removeChild(dl);
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    lastBackupStore.recordNow();
  }

  function applyReplace(cards: Card[]) {
    cardStore.replace(cards);
    pendingRestore = null;
    statusType = "success";
    statusMessage = `Replaced wallet with ${cards.length} ${cards.length === 1 ? "card" : "cards"}.`;
  }

  function applyMerge(cards: Card[]) {
    const { added, skipped } = cardStore.merge(cards);
    pendingRestore = null;
    statusType = "success";
    statusMessage =
      skipped > 0
        ? `Merged ${added} new ${added === 1 ? "card" : "cards"} (${skipped} duplicate${skipped === 1 ? "" : "s"} skipped).`
        : `Merged ${added} new ${added === 1 ? "card" : "cards"}.`;
  }

  function handleFile(e: Event) {
    const target = e.target as HTMLInputElement;
    if (!target.files || target.files.length === 0) return;

    statusMessage = "";
    pendingRestore = null;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        if (!evt.target?.result) {
          throw new Error("Empty file");
        }
        const parsed: unknown = JSON.parse(evt.target.result as string);
        if (!Array.isArray(parsed)) {
          throw new Error("Backup must be a JSON array of cards.");
        }

        const upgraded = migrateCards(parsed);
        if (parsed.length > 0 && upgraded.length === 0) {
          throw new Error("No valid cards found in backup file.");
        }

        if (cardStore.items.length > 0) {
          pendingRestore = upgraded;
        } else {
          applyReplace(upgraded);
        }
      } catch {
        statusType = "error";
        statusMessage = "Invalid backup file. Please select a Loyal JSON backup.";
      }
    };
    reader.readAsText(target.files[0]);
    target.value = "";
  }
</script>

<BottomSheet title="Settings" {onclose}>
  <div class="setting-group">
    <label for="themeSelect" class="setting-label">
      <Moon size={15} />
      <span>Theme Preference</span>
    </label>
    <select id="themeSelect" class="setting-select" bind:value={themeStore.current}>
      <option value="system">System Default</option>
      <option value="light">Light Mode</option>
      <option value="dark">Dark Mode</option>
    </select>
  </div>

  <div class="setting-group">
    <label for="regionSelect" class="setting-label">
      <Globe size={15} />
      <span>Brand Catalog Region</span>
    </label>
    <select
      id="regionSelect"
      class="setting-select"
      bind:value={regionStore.current}
    >
      {#each Object.values(REGIONS) as region}
        <option value={region.regionCode}>
          {region.regionName} ({region.regionCode})
        </option>
      {/each}
    </select>
  </div>

  {#if statusMessage}
    <div
      class="status-banner"
      class:status-error={statusType === "error"}
      class:status-success={statusType === "success"}
      role="alert"
    >
      {#if statusType === "error"}
        <AlertCircle size={16} />
      {:else}
        <CheckCircle2 size={16} />
      {/if}
      <span>{statusMessage}</span>
    </div>
  {/if}

  {#if pendingRestore}
    <div class="restore-confirm">
      <p>
        Backup contains <strong>{pendingRestore.length}</strong>
        {pendingRestore.length === 1 ? "card" : "cards"}. How would you like to
        restore into your wallet ({cardStore.items.length} existing)?
      </p>
      <div class="confirm-stack">
        <button
          class="btn"
          onclick={() => pendingRestore && applyMerge(pendingRestore)}
        >
          Merge (Keep Existing)
        </button>
        <div class="confirm-actions">
          <button
            class="btn btn-outline"
            onclick={() => (pendingRestore = null)}
          >
            Cancel
          </button>
          <button
            class="btn btn-danger"
            onclick={() => pendingRestore && applyReplace(pendingRestore)}
          >
            Replace All
          </button>
        </div>
      </div>
    </div>
  {:else}
    <div class="actions-group">
      <button class="btn btn-outline" onclick={backupCards}>
        <Download size={18} />
        Backup to File
      </button>

      <button class="btn btn-outline" onclick={() => fileInput?.click()}>
        <Upload size={18} />
        Restore from File
      </button>
    </div>

    <p class="backup-meta">
      Last backed up: <strong>{lastBackupLabel}</strong>
    </p>
  {/if}

  <input
    type="file"
    bind:this={fileInput}
    onchange={handleFile}
    style="display:none"
    accept=".json"
  />

  <p class="version-tag">
    App Version: <strong>v{version}</strong>
  </p>
</BottomSheet>

<style>
  .setting-group {
    margin-bottom: 20px;
    text-align: left;
  }

  .setting-label {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--text-secondary);
    margin-bottom: 6px;
  }

  .setting-select {
    width: 100%;
    padding: 12px 14px;
    border-radius: 10px;
    border: 1px solid var(--border-color);
    background: var(--bg-body);
    color: var(--text-primary);
    font-size: 0.95rem;
    font-weight: 500;
    outline: none;
    transition: border-color 0.15s ease;
    appearance: auto;
  }

  .setting-select:focus {
    border-color: var(--primary);
  }

  .status-banner {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 14px;
    border-radius: 10px;
    font-size: 0.85rem;
    margin-bottom: 12px;
  }

  .status-error {
    background: #fef2f2;
    color: #ef4444;
  }

  .status-success {
    background: #ecfdf5;
    color: #059669;
  }

  :global(:root.dark) .status-error {
    background: rgba(239, 68, 68, 0.15);
    color: #fca5a5;
  }

  :global(:root.dark) .status-success {
    background: rgba(16, 185, 129, 0.15);
    color: #6ee7b7;
  }

  .restore-confirm {
    border: 1px solid var(--border-color);
    background: var(--bg-body);
    border-radius: 12px;
    padding: 14px;
    margin-top: 10px;
    text-align: center;
  }

  .restore-confirm p {
    margin: 0 0 12px;
    font-size: 0.9rem;
    color: var(--text-primary);
  }

  .confirm-stack {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .confirm-actions {
    display: flex;
    gap: 8px;
  }

  .actions-group {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-top: 10px;
  }

  .backup-meta {
    text-align: center;
    margin: 12px 0 0;
    color: var(--text-secondary);
    font-size: 0.8rem;
  }

  .version-tag {
    text-align: center;
    margin-top: 18px;
    color: var(--text-secondary);
    font-size: 0.85em;
  }
</style>
