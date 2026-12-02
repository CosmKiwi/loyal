<!-- src/components/AddCard.svelte -->
<script lang="ts">
  import { Camera, AlertCircle } from "@lucide/svelte";
  import { Html5Qrcode, Html5QrcodeScannerState } from "html5-qrcode";
  import BottomSheet from "./BottomSheet.svelte";
  import CardForm from "./CardForm.svelte";
  import { cardStore } from "../store";
  import { getDeterministicColor } from "../presets";
  import type { BarcodeFormat } from "../types";

  let { onclose } = $props<{ onclose: () => void }>();

  let storeName = $state("");
  let cardName = $state("");
  let barcodeNumber = $state("");
  let customerNumber = $state("");
  let format = $state<BarcodeFormat>("CODE128");
  let color = $state("");

  let isScanning = $state(false);
  let scanError = $state("");
  let formError = $state("");
  let scannerRef = $state<HTMLElement | null>(null);

  function mapScannedFormat(formatName?: string): BarcodeFormat | null {
    if (!formatName) return null;
    switch (formatName.toUpperCase()) {
      case "QR_CODE":
        return "QR";
      case "EAN_13":
        return "EAN13";
      case "UPC_A":
      case "UPC_E":
        return "UPC";
      case "CODE_128":
        return "CODE128";
      default:
        return null;
    }
  }

  $effect(() => {
    if (!isScanning || !scannerRef) return;

    const scanner = new Html5Qrcode(scannerRef.id);
    let isRunning = false;
    let cancelled = false;

    scanner
      .start(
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
      )
      .then(() => {
        if (cancelled) {
          scanner
            .stop()
            .then(() => scanner.clear())
            .catch(() => {});
          return;
        }
        isRunning = true;
      })
      .catch(() => {
        if (cancelled) return;
        isRunning = false;
        isScanning = false;
        scanError = "Camera not available. Please enter details manually.";
      });

    return () => {
      cancelled = true;
      if (
        isRunning ||
        scanner.getState() === Html5QrcodeScannerState.SCANNING
      ) {
        scanner
          .stop()
          .then(() => scanner.clear())
          .catch(() => {});
      } else {
        try {
          scanner.clear();
        } catch {}
      }
    };
  });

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
    <button
      class="btn btn-dark"
      onclick={() => {
        scanError = "";
        isScanning = true;
      }}
    >
      <Camera size={18} />
      Scan Card
    </button>
  {/if}

  {#if isScanning}
    <div id="scanner-container" style="margin: 12px 0;">
      <div
        id="reader"
        bind:this={scannerRef}
        style="border-radius: 8px; overflow: hidden;"
      ></div>
      <button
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
    bind:format
    bind:color
  />

  {#if formError}
    <div class="error-badge form-error" role="alert">
      <AlertCircle size={16} />
      <span>{formError}</span>
    </div>
  {/if}

  <button class="btn" style="margin-top: 16px;" onclick={saveCard}>
    Save Card
  </button>
</BottomSheet>

<style>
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

  .form-error {
    margin-top: 12px;
    margin-bottom: 0;
  }

  :global(:root.dark) .error-badge {
    background: rgba(239, 68, 68, 0.15);
    color: #fca5a5;
  }
</style>
