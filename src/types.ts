// src/types.ts
export type BarcodeFormat =
  | "CODE128"
  | "EAN13"
  | "EAN8"
  | "UPC"
  | "CODE39"
  | "ITF"
  | "codabar"
  | "QR";

export interface Card {
  id: string;
  store_name: string;
  card_name?: string;
  barcode_number: string;
  customer_number?: string;
  notes?: string;
  format: BarcodeFormat;
  color: string;
}

export const SUPPORTED_FORMATS: { value: BarcodeFormat; label: string }[] = [
  { value: "CODE128", label: "Code 128 (Standard)" },
  { value: "EAN13", label: "EAN-13 (Supermarkets)" },
  { value: "EAN8", label: "EAN-8 (Short Retail)" },
  { value: "UPC", label: "UPC (12 digits)" },
  { value: "CODE39", label: "Code 39 (Libraries / Gyms)" },
  { value: "ITF", label: "ITF (Interleaved 2 of 5)" },
  { value: "codabar", label: "Codabar (Legacy Cards)" },
  { value: "QR", label: "QR Code" },
];
