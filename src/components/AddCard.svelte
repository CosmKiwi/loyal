<!-- src/components/AddCard.svelte -->
<script lang="ts">
  import {
    Camera,
    Image as ImageIcon,
    AlertCircle,
    AlertTriangle,
  } from "@lucide/svelte";
  import BottomSheet from "./BottomSheet.svelte";
  import CardForm from "./CardForm.svelte";
  import { cardStore } from "../store";
  import { getDeterministicColor } from "../presets";
  import type { BarcodeFormat } from "../types";

  let { onclose }: { onclose: () => void } = $props();

  let storeName = $state("");
  let cardName = $state("");
  let barcodeNumber = $state("");
  let customerNumber = $state("");
  let notes = $state("");
  let format = $state<BarcodeFormat>("CODE128");
  let color = $state("");

  let isScanning = $state(false);
  let isDecodingImage = $state(false);
  let scanError = $state("");
  let formError = $state("");
  let scannerRef = $state<HTMLElement | null>(null);
  let imageInput = $state<HTMLInputElement | null>(null);

  let duplicateCard = $derived.by(() => {
    const normalized = barcodeNumber.trim().toLowerCase();
    if (!normalized) return null;
    return (
      cardStore.items.find(
        (c) => c.barcode_number.trim().toLowerCase() === normalized,
      ) ?? null
    );
  });

  function mapScannedFormat(formatName?: string): BarcodeFormat | null {
    if (!formatName) return null;
    switch (formatName.toUpperCase()) {
      case "QR_CODE":
        return "QR";
      case "EAN_13":
        return "EAN13";
      case "EAN_8":
        return "EAN8";
      case "UPC_A":
      case "UPC_E":
        return "UPC";
      case "CODE_128":
        return "CODE128";
      case "CODE_39":
        return "CODE39";
      case "ITF":
        return "ITF";
      case "CODABAR":
        return "codabar";
      default:
        return null;
    }
  }

  $effect(() => {
    if (!isScanning || !scannerRef) return;

    const readerId = scannerRef.id;
    let isRunning = false;
    let cancelled = false;
    let scannerInstance: {
      start: Function;
      stop: () => Promise<void>;
      clear: () => void;
      getState: () => number;
    } | null = null;
    let scanningStateValue = 2;

    (async () => {
      try {
        const { Html5Qrcode, Html5QrcodeScannerState } = await import(
          "html5-qrcode"
        );
        if (cancelled) return;

        scanningStateValue = Html5QrcodeScannerState.SCANNING;
        const scanner = new Html5Qrcode(readerId);
        scannerInstance = scanner;

        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 150 } },
          (decodedText, decodedResult) => {
            if (cancelled) return;
            barcodeNumber = decodedText;
            const detected = mapScannedFormat(
              decodedResult?.result?.format?.formatName,
            );
            if (detected) {
              format = detected;
            }
            scanError = "";
            formError = "";
            isScanning = false;
          },
          undefined,
        );

        if (cancelled) {
          scanner
            .stop()
            .then(() => scanner.clear())
            .catch(() => {});
          return;
        }
        isRunning = true;
      } catch {
        if (cancelled) return;
        isRunning = false;
        isScanning = false;
        scanError = "Camera not available. Please enter details manually.";
      }
    })();

    return () => {
      cancelled = true;
      if (!scannerInstance) return;
      if (isRunning || scannerInstance.getState() === scanningStateValue) {
        scannerInstance
          .stop()
          .then(() => scannerInstance?.clear())
          .catch(() => {});
      } else {
        try {
          scannerInstance.clear();
        } catch {}
      }
    };
  });

  async function handleImageScan(e: Event) {
    const target = e.target as HTMLInputElement;
    const file = target.files?.[0];
    if (!file) return;

    scanError = "";
    formError = "";
    isDecodingImage = true;

    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const scanner = new Html5Qrcode("file-scanner-reader");
      try {
        const decoded = await scanner.scanFileV2(file, false);
        barcodeNumber = decoded.decodedText;
        const detected = mapScannedFormat(
          decoded?.result?.format?.formatName,
        );
        if (detected) {
          format = detected;
        }
      } finally {
        try {
          scanner.clear();
        } catch {}
      }
    } catch {
      scanError =
        "No barcode found in that image. Try cropping closer or enter manually.";
    } finally {
      isDecodingImage = false;
      target.value = "";
    }
  }

  function saveCard() {
    if (!storeName.trim() || !barcodeNumber.trim()) {
      formError = "Card Type and Barcode Number are required.";
      return;
    }

    formError = "";
    cardStore.add({
      store_name: storeName.trim(),
      card_name: cardName.trim() || undefined,
      barcode_number: barcodeNumber.trim(),
      customer_number: customerNumber.trim() || undefined,
      notes: notes.trim() || undefined,
      format,
      color: color || getDeterministicColor(storeName.trim()),
    });

    onclose();
  }
</script>

<BottomSheet title="Add New Card" {onclose}>
  {#if scanError}
    <div class="error-badge" role="alert">
      <AlertCircle size={16} />
      <span>{scanError}</span>
    </div>
  {/if}

  {#if !isScanning}
    <div class="scan-actions-row">
      <button
        type="button"
        class="btn btn-dark"
        onclick={() => {
          scanError = "";
          isScanning = true;
        }}
      >
        <Camera size={18} />
        Scan Card
      </button>

      <button
        type="button"
        class="btn btn-outline"
        disabled={isDecodingImage}
        onclick={() => imageInput?.click()}
      >
        <ImageIcon size={18} />
        {isDecodingImage ? "Reading..." : "From Image"}
      </button>
    </div>
  {/if}

  <input
    type="file"
    accept="image/*"
    bind:this={imageInput}
    onchange={handleImageScan}
    style="display: none;"
  />
  <div id="file-scanner-reader" style="display: none;"></div>

  {#if isScanning}
    <div id="scanner-container" style="margin: 12px 0;">
      <div
        id="reader"
        bind:this={scannerRef}
        style="border-radius: 8px; overflow: hidden;"
      ></div>
      <button
        type="button"
        class="btn btn-danger"
        style="margin-top: 10px;"
        onclick={() => (isScanning = false)}
      >
        Stop Scanning
      </button>
    </div>
  {/if}

  <CardForm
    bind:storeName
    bind:cardName
    bind:barcodeNumber
    bind:customerNumber
    bind:notes
    bind:format
    bind:color
  />

  {#if duplicateCard}
    <div class="warning-badge" role="status">
      <AlertTriangle size={16} />
      <span>
        This barcode is already saved under
        <strong>{duplicateCard.card_name || duplicateCard.store_name}</strong>.
      </span>
    </div>
  {/if}

  {#if formError}
    <div class="error-badge form-error" role="alert">
      <AlertCircle size={16} />
      <span>{formError}</span>
    </div>
  {/if}

  <button type="button" class="btn" style="margin-top: 16px;" onclick={saveCard}>
    Save Card
  </button>
</BottomSheet>

<style>
  .scan-actions-row {
    display: flex;
    gap: 8px;
  }

  .error-badge {
    display: flex;
    align-items: center;
    gap: 8px;
    background: #fef2f2;
    color: #ef4444;
    padding: 10px 14px;
    border-radius: 10px;
    font-size: 0.85rem;
    margin-bottom: 12px;
  }

  .warning-badge {
    display: flex;
    align-items: center;
    gap: 8px;
    background: #fffbeb;
    color: #b45309;
    padding: 10px 14px;
    border-radius: 10px;
    font-size: 0.85rem;
    margin-top: 12px;
  }

  .form-error {
    margin-top: 12px;
    margin-bottom: 0;
  }

  :global(:root.dark) .error-badge {
    background: rgba(239, 68, 68, 0.15);
    color: #fca5a5;
  }

  :global(:root.dark) .warning-badge {
    background: rgba(245, 158, 11, 0.15);
    color: #fcd34d;
  }
</style>
