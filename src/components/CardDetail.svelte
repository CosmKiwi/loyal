<!-- src/components/CardDetail.svelte -->
<script lang="ts">
  import {
    Sun,
    Trash2,
    Edit3,
    Check,
    X,
    ArrowLeft,
    AlertCircle,
    Copy,
    Maximize2,
  } from "@lucide/svelte";
  import CardForm from "./CardForm.svelte";
  import BarcodeView from "./BarcodeView.svelte";
  import { cardStore } from "../store";
  import { SUPPORTED_FORMATS, type Card, type BarcodeFormat } from "../types";

  let {
    card,
    onclose,
    ondelete,
  } = $props<{
    card: Card;
    onclose: () => void;
    ondelete: () => void;
  }>();

  let isEditing = $state(false);
  let confirmDelete = $state(false);
  let isZoomed = $state(false);
  let editError = $state("");
  let copiedField = $state<"barcode" | "customer" | null>(null);
  let copyTimer: ReturnType<typeof setTimeout> | null = null;

  let draftStoreName = $state("");
  let draftCardName = $state("");
  let draftBarcodeNumber = $state("");
  let draftCustomerNumber = $state("");
  let draftNotes = $state("");
  let draftFormat = $state<BarcodeFormat>("CODE128");
  let draftColor = $state("");

  let renderKey = $state(0);

  function resetDraft() {
    draftStoreName = card.store_name;
    draftCardName = card.card_name || "";
    draftBarcodeNumber = card.barcode_number;
    draftCustomerNumber = card.customer_number || "";
    draftNotes = card.notes || "";
    draftFormat = card.format;
    draftColor = card.color;
    editError = "";
  }

  $effect(() => {
    if (!isEditing) {
      resetDraft();
    }
  });

  // Clean up copy feedback timer on unmount
  $effect(() => {
    return () => {
      if (copyTimer !== null) {
        clearTimeout(copyTimer);
      }
    };
  });

  // Lock background page scroll while detail overlay is mounted
  $effect(() => {
    document.body.classList.add("no-scroll");
    return () => {
      document.body.classList.remove("no-scroll");
    };
  });

  // Close or step back on Escape key
  $effect(() => {
    function handleKeydown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (isZoomed) {
        isZoomed = false;
      } else if (isEditing) {
        cancelEdit();
      } else if (confirmDelete) {
        confirmDelete = false;
      } else {
        onclose();
      }
    }

    window.addEventListener("keydown", handleKeydown);
    return () => window.removeEventListener("keydown", handleKeydown);
  });

  // WakeLock & mobile wake-up management
  $effect(() => {
    let wakeLock: WakeLockSentinel | null = null;
    let disposed = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    async function requestWakeLock() {
      try {
        if (
          !disposed &&
          "wakeLock" in navigator &&
          document.visibilityState === "visible"
        ) {
          const sentinel = await navigator.wakeLock.request("screen");
          if (disposed) {
            await sentinel.release().catch(() => {});
            return;
          }
          wakeLock = sentinel;
          wakeLock.addEventListener("release", () => {
            if (wakeLock === sentinel) {
              wakeLock = null;
            }
          });
        }
      } catch (err: any) {
        console.warn(`WakeLock failed: ${err?.name}`);
      }
    }

    async function releaseWakeLock() {
      if (wakeLock !== null) {
        const sentinel = wakeLock;
        wakeLock = null;
        try {
          await sentinel.release();
        } catch (err) {
          console.warn(err);
        }
      }
    }

    function handleResume() {
      if (retryTimer !== null) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
      if (document.visibilityState === "visible") {
        retryTimer = setTimeout(() => {
          retryTimer = null;
          if (!disposed && !isEditing) {
            requestAnimationFrame(() => {
              if (!disposed && !isEditing) {
                renderKey += 1;
              }
            });
          }
          requestWakeLock();
        }, 150);
      } else {
        releaseWakeLock();
      }
    }

    requestWakeLock();
    document.addEventListener("visibilitychange", handleResume);
    document.addEventListener("resume", handleResume);
    window.addEventListener("pageshow", handleResume);

    return () => {
      disposed = true;
      if (retryTimer !== null) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
      releaseWakeLock();
      document.removeEventListener("visibilitychange", handleResume);
      document.removeEventListener("resume", handleResume);
      window.removeEventListener("pageshow", handleResume);
    };
  });

  function startEdit() {
    resetDraft();
    isEditing = true;
  }

  function cancelEdit() {
    resetDraft();
    isEditing = false;
  }

  async function copyText(text: string, field: "barcode" | "customer") {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      copiedField = field;
      if (copyTimer !== null) clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        copiedField = null;
        copyTimer = null;
      }, 1600);
    } catch {
      // Clipboard API unavailable
    }
  }

  function saveEdit() {
    if (!draftStoreName.trim() || !draftBarcodeNumber.trim()) {
      editError = "Card Type and Barcode Number are required.";
      return;
    }

    editError = "";
    cardStore.update(card.id, {
      store_name: draftStoreName.trim(),
      card_name: draftCardName.trim() || undefined,
      barcode_number: draftBarcodeNumber.trim(),
      customer_number: draftCustomerNumber.trim() || undefined,
      notes: draftNotes.trim() || undefined,
      format: draftFormat,
      color: draftColor,
    });
    isEditing = false;
  }

  function changeFormat(e: Event) {
    const newFormat = (e.target as HTMLSelectElement).value as BarcodeFormat;
    cardStore.update(card.id, { format: newFormat });
  }
</script>

<div
  class="dark-overlay"
  role="dialog"
  aria-modal="true"
  aria-label={isEditing ? "Edit Card" : card.card_name || card.store_name}
>
  <div class="overlay-inner">
    {#if isEditing}
      <div class="barcode-card edit-card">
        <h2 style="margin: 0 0 8px 0;">Edit Card</h2>

        <CardForm
          bind:storeName={draftStoreName}
          bind:cardName={draftCardName}
          bind:barcodeNumber={draftBarcodeNumber}
          bind:customerNumber={draftCustomerNumber}
          bind:notes={draftNotes}
          bind:format={draftFormat}
          bind:color={draftColor}
        />

        {#if editError}
          <div class="edit-error-badge" role="alert">
            <AlertCircle size={16} />
            <span>{editError}</span>
          </div>
        {/if}

        <div style="margin-top: 16px; display: flex; gap: 10px; width: 100%;">
          <button class="btn btn-outline" onclick={cancelEdit}>
            <X size={16} /> Cancel
          </button>
          <button class="btn" onclick={saveEdit}>
            <Check size={16} /> Save
          </button>
        </div>
      </div>
    {:else}
      <div
        class="barcode-card"
        style="border-top: 6px solid {card.color};"
      >
        <h1 class="store-heading">{card.card_name || card.store_name}</h1>
        {#if card.card_name}
          <p class="brand-subheading">{card.store_name}</p>
        {/if}
        {#if card.customer_number}
          <button
            type="button"
            class="copy-pill"
            onclick={() => copyText(card.customer_number!, "customer")}
            aria-label="Copy customer ID"
          >
            <span>ID: {card.customer_number}</span>
            {#if copiedField === "customer"}
              <Check size={13} class="copied-icon" />
              <span class="copied-text">Copied</span>
            {:else}
              <Copy size={13} />
            {/if}
          </button>
        {/if}

        <select
          id="formatSelector"
          aria-label="Barcode format"
          value={card.format}
          onchange={changeFormat}
        >
          {#each SUPPORTED_FORMATS as fmt}
            <option value={fmt.value}>{fmt.label}</option>
          {/each}
        </select>

        <button
          type="button"
          class="barcode-tap-target"
          onclick={() => (isZoomed = true)}
          aria-label="Expand barcode full screen"
        >
          <BarcodeView
            value={card.barcode_number}
            format={card.format}
            redrawTrigger={renderKey}
          />
        </button>

        <div class="barcode-tools-row">
          <button
            type="button"
            class="chip-btn"
            onclick={() => copyText(card.barcode_number, "barcode")}
          >
            {#if copiedField === "barcode"}
              <Check size={14} class="copied-icon" />
              <span class="copied-text">Copied!</span>
            {:else}
              <Copy size={14} />
              <span>Copy Number</span>
            {/if}
          </button>

          <button
            type="button"
            class="chip-btn"
            onclick={() => (isZoomed = true)}
          >
            <Maximize2 size={14} />
            <span>Expand</span>
          </button>
        </div>

        {#if card.notes}
          <div class="notes-box">{card.notes}</div>
        {/if}

        <div class="brightness-nudge">
          <Sun size={16} />
          <span>Scanner not reading? Tap barcode to expand or boost brightness.</span>
        </div>

        <hr class="card-inner-divider" />

        {#if confirmDelete}
          <div class="delete-box">
            <p>Delete this card?</p>
            <div style="display: flex; gap: 8px; width: 100%;">
              <button
                class="btn light-outline-btn"
                style="flex: 1;"
                onclick={() => (confirmDelete = false)}
              >
                Cancel
              </button>
              <button class="btn btn-danger" style="flex: 1;" onclick={ondelete}>
                Delete
              </button>
            </div>
          </div>
        {:else}
          <div class="card-action-row">
            <button class="subtle-btn" onclick={startEdit}>
              <Edit3 size={16} /> Edit
            </button>
            <button
              class="subtle-btn danger"
              onclick={() => (confirmDelete = true)}
            >
              <Trash2 size={16} /> Delete Card
            </button>
          </div>
        {/if}
      </div>

      <button class="btn-back" onclick={onclose}>
        <ArrowLeft size={18} />
        Back to Wallet
      </button>
    {/if}
  </div>
</div>

{#if isZoomed}
  <button
    type="button"
    class="zoom-overlay"
    onclick={() => (isZoomed = false)}
    aria-label="Close expanded barcode"
  >
    <div class="zoom-content" class:zoom-rotate={card.format !== "QR"}>
      <BarcodeView
        value={card.barcode_number}
        format={card.format}
        redrawTrigger={renderKey}
        large={true}
      />
      <span class="zoom-hint">Tap anywhere to close</span>
    </div>
  </button>
{/if}

<style>
  .dark-overlay {
    position: fixed;
    inset: 0;
    height: 100dvh;
    background: rgba(15, 23, 42, 0.94);
    display: flex;
    flex-direction: column;
    align-items: center;
    z-index: 1000;
    padding: 20px;
    overflow-y: auto;
    overscroll-behavior: contain;
    touch-action: pan-y;
  }

  .overlay-inner {
    margin: auto 0;
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .barcode-card {
    background: #ffffff;
    color: #0f172a;
    padding: 24px 20px;
    border-radius: 20px;
    width: 100%;
    max-width: 380px;
    box-shadow: 0 20px 40px -15px rgba(0, 0, 0, 0.5);
    display: flex;
    flex-direction: column;
    align-items: center;
    flex-shrink: 0;
  }

  .edit-card {
    background: var(--bg-surface);
    color: var(--text-primary);
  }

  .store-heading {
    margin: 0;
    font-size: 1.4rem;
    font-weight: 800;
    text-align: center;
  }

  .brand-subheading {
    margin: 2px 0 6px;
    color: #64748b;
    font-size: 0.9em;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .copy-pill {
    margin: 4px 0 12px;
    padding: 4px 10px;
    border-radius: 999px;
    border: 1px solid #e2e8f0;
    background: #f8fafc;
    color: #475569;
    font-size: 0.82rem;
    font-weight: 500;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    transition: background 0.15s ease, border-color 0.15s ease;
  }

  .copy-pill:hover {
    background: #f1f5f9;
    border-color: #cbd5e1;
  }

  .barcode-tap-target {
    width: 100%;
    padding: 0;
    margin: 0;
    border: none;
    background: transparent;
    cursor: zoom-in;
    display: block;
  }

  .barcode-tools-row {
    display: flex;
    gap: 8px;
    justify-content: center;
    margin-top: 8px;
    width: 100%;
  }

  .chip-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border-radius: 999px;
    border: 1px solid #e2e8f0;
    background: #f8fafc;
    color: #334155;
    font-size: 0.78rem;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.15s ease;
  }

  .chip-btn:hover {
    background: #f1f5f9;
  }

  :global(.copied-icon),
  .copied-text {
    color: #059669;
  }

  .notes-box {
    width: 100%;
    margin-top: 12px;
    padding: 10px 12px;
    border-radius: 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    color: #334155;
    font-size: 0.84rem;
    line-height: 1.4;
    text-align: left;
    white-space: pre-wrap;
    word-break: break-word;
  }

  select {
    width: 100%;
    padding: 8px 12px;
    border-radius: 8px;
    border: 1px solid #e2e8f0;
    background: #f8fafc;
    color: #334155;
    font-size: 0.85rem;
    margin-bottom: 12px;
  }

  .brightness-nudge {
    margin-top: 14px;
    color: #94a3b8;
    font-size: 0.78rem;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .card-inner-divider {
    border: 0;
    height: 1px;
    background: #f1f5f9;
    width: 100%;
    margin: 16px 0 12px;
  }

  .card-action-row {
    width: 100%;
    display: flex;
    justify-content: space-between;
  }

  .subtle-btn {
    background: transparent;
    border: none;
    color: #64748b;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 0.85rem;
    font-weight: 600;
    padding: 8px;
    cursor: pointer;
    border-radius: 6px;
  }

  .subtle-btn:hover {
    background: #f1f5f9;
    color: #0f172a;
  }

  .subtle-btn.danger {
    color: #ef4444;
  }

  .subtle-btn.danger:hover {
    background: #fef2f2;
  }

  .delete-box {
    width: 100%;
    text-align: center;
  }

  .delete-box p {
    margin: 0 0 10px;
    color: #ef4444;
    font-size: 0.85rem;
    font-weight: 600;
  }

  .light-outline-btn {
    background: transparent;
    border: 1px solid #cbd5e1;
    color: #334155;
  }

  .light-outline-btn:hover {
    background: #f1f5f9;
    color: #0f172a;
  }

  .edit-error-badge {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 8px;
    background: #fef2f2;
    color: #ef4444;
    padding: 10px 14px;
    border-radius: 10px;
    font-size: 0.85rem;
    margin-top: 12px;
  }

  :global(:root.dark) .edit-error-badge {
    background: rgba(239, 68, 68, 0.15);
    color: #fca5a5;
  }

  .btn-back {
    margin-top: 20px;
    background: rgba(255, 255, 255, 0.15);
    color: white;
    border: 1px solid rgba(255, 255, 255, 0.25);
    padding: 10px 22px;
    border-radius: 999px;
    cursor: pointer;
    font-size: 0.9rem;
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    transition: background 0.15s ease;
    flex-shrink: 0;
  }

  .btn-back:hover {
    background: rgba(255, 255, 255, 0.25);
  }

  .zoom-overlay {
    position: fixed;
    inset: 0;
    z-index: 1100;
    background: #ffffff;
    border: none;
    padding: 20px;
    margin: 0;
    width: 100%;
    height: 100dvh;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: zoom-out;
  }

  .zoom-content {
    width: min(92vw, 520px);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
  }

  @media (orientation: portrait) {
    .zoom-content.zoom-rotate {
      width: min(82dvh, 560px);
      transform: rotate(90deg);
    }
  }

  .zoom-hint {
    color: #94a3b8;
    font-size: 0.8rem;
    font-weight: 500;
  }
</style>
