<!-- src/components/CardForm.svelte -->
<script lang="ts">
  import { X, ChevronDown } from "@lucide/svelte";
  import { regionStore } from "../store";
  import { REGIONS, QUICK_PALETTE, getDeterministicColor } from "../presets";
  import { SUPPORTED_FORMATS, type BarcodeFormat } from "../types";

  let {
    storeName = $bindable(""),
    cardName = $bindable(""),
    barcodeNumber = $bindable(""),
    customerNumber = $bindable(""),
    notes = $bindable(""),
    format = $bindable<BarcodeFormat>("CODE128"),
    color = $bindable(""),
  }: {
    storeName: string;
    cardName: string;
    barcodeNumber: string;
    customerNumber: string;
    notes?: string;
    format: BarcodeFormat;
    color: string;
  } = $props();

  let showPresets = $state(false);
  let hasManualColor = $state(false);
  let comboboxRef = $state<HTMLElement | null>(null);

  // If the form starts with an existing color (e.g. Edit mode), treat it as manual until cleared
  let initializedColor = false;
  $effect(() => {
    if (!initializedColor) {
      initializedColor = true;
      if (color) {
        hasManualColor = true;
      }
    }
  });

  // Close presets dropdown on outside click or Escape
  $effect(() => {
    if (!showPresets) return;

    function handleOutsidePointer(e: PointerEvent) {
      if (comboboxRef && !comboboxRef.contains(e.target as Node)) {
        showPresets = false;
      }
    }

    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        showPresets = false;
      }
    }

    document.addEventListener("pointerdown", handleOutsidePointer);
    window.addEventListener("keydown", handleEscape, true);
    return () => {
      document.removeEventListener("pointerdown", handleOutsidePointer);
      window.removeEventListener("keydown", handleEscape, true);
    };
  });

  let currentBrands = $derived(
    REGIONS[regionStore.current]?.brands ?? REGIONS["NZ"].brands,
  );

  let filteredBrands = $derived(
    storeName.trim() === ""
      ? currentBrands
      : currentBrands.filter((b) =>
          b.name.toLowerCase().includes(storeName.trim().toLowerCase()),
        ),
  );

  function selectBrand(brand: {
    name: string;
    color: string;
    format: BarcodeFormat;
  }) {
    storeName = brand.name;
    color = brand.color;
    format = brand.format;
    hasManualColor = false;
    showPresets = false;
  }

  function handleInput(val: string) {
    storeName = val;
    const trimmed = val.trim();
    const match = currentBrands.find(
      (b) => b.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (match) {
      color = match.color;
      format = match.format;
      hasManualColor = false;
    } else if (!hasManualColor) {
      color = trimmed ? getDeterministicColor(trimmed) : "";
    }
  }

  function clearStoreName() {
    storeName = "";
    color = "";
    hasManualColor = false;
    showPresets = true;
  }

  function handleComboboxFocusOut(e: FocusEvent) {
    const nextTarget = e.relatedTarget as Node | null;
    if (comboboxRef && (!nextTarget || !comboboxRef.contains(nextTarget))) {
      showPresets = false;
    }
  }
</script>

<div class="card-form">
  <!-- Brand / Store Type Picker -->
  <div
    class="combobox-wrapper"
    bind:this={comboboxRef}
    onfocusout={handleComboboxFocusOut}
  >
    <div class="input-with-actions">
      <input
        type="text"
        class="combobox-input"
        aria-label="Card Type"
        placeholder="Card Type (e.g. Club+, Everyday Rewards)"
        value={storeName}
        onfocus={() => (showPresets = true)}
        oninput={(e) => handleInput((e.target as HTMLInputElement).value)}
      />
      <div class="input-trailing-icons">
        {#if storeName}
          <button
            type="button"
            class="icon-btn-subtle"
            onclick={clearStoreName}
            aria-label="Clear card type"
          >
            <X size={16} />
          </button>
        {/if}
        <button
          type="button"
          class="icon-btn-subtle"
          onclick={() => (showPresets = !showPresets)}
          aria-label="Toggle brand options"
          aria-expanded={showPresets}
        >
          <ChevronDown size={18} />
        </button>
      </div>
    </div>

    {#if showPresets}
      <div class="presets-menu">
        {#each filteredBrands as brand}
          <button
            type="button"
            class="preset-item"
            onclick={() => selectBrand(brand)}
          >
            <span
              class="preset-color-badge"
              style="background-color: {brand.color};"
            ></span>
            <span>{brand.name}</span>
          </button>
        {/each}
        {#if filteredBrands.length === 0}
          <div class="preset-empty">Custom Card: "{storeName}"</div>
        {/if}
      </div>
    {/if}
  </div>

  <!-- Optional Custom Card Name / Nickname -->
  <input
    type="text"
    aria-label="Card Name (optional)"
    bind:value={cardName}
    placeholder="Card Name (optional, e.g. Mum's Card, Work)"
  />

  <input
    type="text"
    aria-label="Barcode Number"
    bind:value={barcodeNumber}
    placeholder="Barcode Number"
  />
  <input
    type="text"
    aria-label="Customer or Member ID (optional)"
    bind:value={customerNumber}
    placeholder="Customer / Member ID (optional)"
  />

  <textarea
    rows="2"
    class="notes-input"
    aria-label="Notes (optional)"
    bind:value={notes}
    placeholder="Notes (optional, e.g. PIN, expiry, linked email)"
  ></textarea>

  <div class="meta-row">
    <select
      bind:value={format}
      class="format-dropdown"
      aria-label="Barcode format"
    >
      {#each SUPPORTED_FORMATS as fmt}
        <option value={fmt.value}>{fmt.label}</option>
      {/each}
    </select>

    <label
      class="color-swatch-btn"
      style="background-color: {color || '#4f46e5'};"
      aria-label="Choose custom card color"
    >
      <input
        type="color"
        value={color || "#4f46e5"}
        oninput={(e) => {
          color = (e.target as HTMLInputElement).value;
          hasManualColor = true;
        }}
        class="hidden-color-input"
        title="Choose custom color"
      />
    </label>
  </div>

  <div class="palette-strip">
    {#each QUICK_PALETTE as c}
      <button
        type="button"
        class="palette-bubble"
        class:selected={color.toLowerCase() === c.toLowerCase()}
        style="background-color: {c};"
        onclick={() => {
          color = c;
          hasManualColor = true;
        }}
        aria-label="Pick color {c}"
      ></button>
    {/each}
  </div>
</div>

<style>
  .card-form {
    display: flex;
    flex-direction: column;
    width: 100%;
    margin-top: 10px;
  }

  .combobox-wrapper {
    position: relative;
    width: 100%;
  }

  .input-with-actions {
    position: relative;
    display: flex;
    align-items: center;
  }

  .combobox-input {
    padding-right: 76px;
  }

  .input-trailing-icons {
    position: absolute;
    right: 10px;
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .icon-btn-subtle {
    background: transparent;
    border: none;
    color: var(--text-secondary);
    padding: 6px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
  }

  .icon-btn-subtle:hover {
    color: var(--text-primary);
    background: rgba(0, 0, 0, 0.05);
  }

  .presets-menu {
    position: absolute;
    top: calc(100% - 4px);
    left: 0;
    right: 0;
    background: var(--bg-surface);
    border: 1px solid var(--border-color);
    border-radius: 12px;
    box-shadow: var(--shadow-md);
    max-height: 180px;
    overflow-y: auto;
    z-index: 200;
    padding: 4px;
  }

  .preset-item {
    width: 100%;
    padding: 10px 12px;
    background: transparent;
    border: none;
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 0.95rem;
    color: var(--text-primary);
    text-align: left;
    cursor: pointer;
    border-radius: 8px;
  }

  .preset-item:hover {
    background: var(--bg-body);
  }

  .preset-color-badge {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .preset-empty {
    padding: 12px;
    font-size: 0.85rem;
    color: var(--text-secondary);
    text-align: center;
  }

  .meta-row {
    display: flex;
    gap: 8px;
    align-items: center;
    margin-top: 4px;
  }

  .format-dropdown {
    flex: 1;
    padding: 12px 14px;
    border-radius: 10px;
    border: 1px solid var(--border-color);
    background: var(--bg-body);
    color: var(--text-primary);
    font-size: 0.9rem;
    font-weight: 500;
    outline: none;
  }

  .color-swatch-btn {
    width: 44px;
    height: 44px;
    border-radius: 10px;
    border: 2px solid var(--border-color);
    cursor: pointer;
    position: relative;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  }

  .hidden-color-input {
    position: absolute;
    opacity: 0;
    width: 100%;
    height: 100%;
    left: 0;
    top: 0;
    cursor: pointer;
  }

  .palette-strip {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 10px;
    padding: 4px 2px;
  }

  .palette-bubble {
    width: 26px;
    height: 26px;
    border-radius: 50%;
    border: 2px solid transparent;
    cursor: pointer;
    padding: 0;
    transition: transform 0.15s ease;
  }

  .palette-bubble:hover {
    transform: scale(1.15);
  }

  .palette-bubble.selected {
    border-color: var(--text-primary);
    transform: scale(1.15);
  }

  .notes-input {
    background: var(--bg-body);
    color: var(--text-primary);
    padding: 11px 15px;
    margin: 8px 0;
    border-radius: 10px;
    border: 1px solid var(--border-color);
    width: 100%;
    display: block;
    font-size: 15px;
    font-family: inherit;
    outline: none;
    resize: vertical;
    min-height: 62px;
    transition: border-color 0.15s ease;
  }

  .notes-input:focus {
    border-color: var(--primary);
  }
</style>
