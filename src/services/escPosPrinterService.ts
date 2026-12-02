/**
 * @file escPosPrinterService.ts
 * @description Pilote d'impression directe ESC/POS pour TPE et imprimantes thermiques (58mm / 80mm)
 * via WebUSB (câble USB) et Web Serial (port COM / Bluetooth SPP).
 */

import type { ReceiptData } from '../utils/receiptGenerator';

const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;

function sanitizeAscii(text: string): number[] {
  const normalized = String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7e]/g, ' ');
  const bytes: number[] = [];
  for (let i = 0; i < normalized.length; i++) {
    bytes.push(normalized.charCodeAt(i));
  }
  return bytes;
}

function padLine(left: string, right: string, width: number): string {
  const l = left.slice(0, Math.max(1, width - right.length - 1));
  const spaces = Math.max(1, width - l.length - right.length);
  return `${l}${' '.repeat(spaces)}${right}`;
}

/**
 * Construit le buffer binaire ESC/POS complet pour un ticket de caisse (58mm ou 80mm).
 */
export function buildEscPosReceiptBytes(
  receipt: ReceiptData,
  paperWidth: '58mm' | '80mm' = '80mm',
  openCashDrawer = false
): Uint8Array {
  const cols = paperWidth === '58mm' ? 32 : 48;
  const sep = '-'.repeat(cols);
  const bytes: number[] = [];

  const pushText = (line: string) => {
    bytes.push(...sanitizeAscii(line), LF);
  };

  // Init imprimante
  bytes.push(ESC, 0x40);

  // En-tête centré + double taille
  bytes.push(ESC, 0x61, 0x01); // Center
  bytes.push(GS, 0x21, 0x11); // Double width + height
  pushText(receipt.storeName.toUpperCase());
  bytes.push(GS, 0x21, 0x00); // Normal size

  if (receipt.storeAddress) pushText(receipt.storeAddress);
  if (receipt.storePhone) pushText(`Tel: ${receipt.storePhone}`);
  pushText(sep);

  // Infos ticket (aligné à gauche)
  bytes.push(ESC, 0x61, 0x00);
  pushText(`Ticket: ${receipt.saleId}`);
  pushText(`Date: ${receipt.date}`);
  if (receipt.sellerName || receipt.cashierName) {
    pushText(`Caissier: ${receipt.sellerName || receipt.cashierName}`);
  }
  pushText(sep);

  // Articles
  for (const item of receipt.items) {
    pushText(item.name);
    const left = `  ${item.quantity} x ${Number(item.price).toLocaleString('fr-FR')} F`;
    const right = `${Number(item.total).toLocaleString('fr-FR')} F`;
    pushText(padLine(left, right, cols));
  }
  pushText(sep);

  // Total en gras + double hauteur
  bytes.push(ESC, 0x45, 0x01); // Bold on
  bytes.push(GS, 0x21, 0x01); // Double height
  pushText(padLine('TOTAL A PAYER', `${Number(receipt.total).toLocaleString('fr-FR')} FCFA`, cols));
  bytes.push(GS, 0x21, 0x00); // Normal
  bytes.push(ESC, 0x45, 0x00); // Bold off

  const methodLabel =
    receipt.paymentMethod === 'CASH'
      ? 'Especes'
      : receipt.paymentMethod === 'DEBT'
        ? 'Credit / Dette'
        : receipt.paymentMethod || 'Mobile Money';
  pushText(padLine('Reglement', methodLabel, cols));

  if (receipt.amountGiven) {
    pushText(padLine('Recu', `${Number(receipt.amountGiven).toLocaleString('fr-FR')} F`, cols));
  }
  if (receipt.changeReturned) {
    pushText(padLine('Monnaie', `${Number(receipt.changeReturned).toLocaleString('fr-FR')} F`, cols));
  }
  pushText(sep);

  // Pied de page centré
  bytes.push(ESC, 0x61, 0x01);
  pushText('Merci pour votre confiance !');
  pushText('Propulse par Nanasore POS');
  bytes.push(LF, LF, LF);

  // Ouverture tiroir-caisse optionnelle (ESC p m t1 t2)
  if (openCashDrawer) {
    bytes.push(ESC, 0x70, 0x00, 0x19, 0xfa);
  }

  // Coupe papier partielle (GS V 66 0)
  bytes.push(GS, 0x56, 0x42, 0x00);

  return new Uint8Array(bytes);
}

export function isWebUsbSupported(): boolean {
  return typeof navigator !== 'undefined' && 'usb' in navigator;
}

export function isWebSerialSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}

/**
 * Envoie le ticket ESC/POS directement à une imprimante thermique / TPE branchée en USB (WebUSB).
 */
export async function printEscPosViaWebUsb(
  receipt: ReceiptData,
  paperWidth: '58mm' | '80mm' = '80mm',
  openCashDrawer = false
): Promise<{ success: boolean; deviceName?: string; error?: string }> {
  if (!isWebUsbSupported()) {
    return { success: false, error: 'WebUSB non supporté sur ce navigateur (utilisez Chrome / Edge Desktop ou Android).' };
  }

  try {
    const usb = (navigator as any).usb;
    const device = await usb.requestDevice({ filters: [] });
    await device.open();
    if (device.configuration === null) {
      await device.selectConfiguration(1);
    }

    const iface = device.configuration?.interfaces?.[0];
    if (!iface) throw new Error('Interface USB imprimante introuvable.');
    await device.claimInterface(iface.interfaceNumber);

    const outEndpoint = iface.alternate?.endpoints?.find((ep: any) => ep.direction === 'out');
    if (!outEndpoint) throw new Error('Endpoint de sortie USB introuvable.');

    const payload = buildEscPosReceiptBytes(receipt, paperWidth, openCashDrawer);
    await device.transferOut(outEndpoint.endpointNumber, payload);
    await device.close();

    return { success: true, deviceName: device.productName || 'Imprimante Thermique USB' };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Impression WebUSB annulée ou impossible.' };
  }
}

/**
 * Envoie le ticket ESC/POS directement à un TPE / imprimante Série ou Bluetooth SPP (Web Serial).
 */
export async function printEscPosViaWebSerial(
  receipt: ReceiptData,
  paperWidth: '58mm' | '80mm' = '80mm',
  openCashDrawer = false
): Promise<{ success: boolean; error?: string }> {
  if (!isWebSerialSupported()) {
    return { success: false, error: 'Web Serial non supporté sur ce navigateur (utilisez Chrome / Edge).' };
  }

  let port: any = null;
  try {
    const serial = (navigator as any).serial;
    port = await serial.requestPort();
    await port.open({ baudRate: 9600 });

    const writer = port.writable.getWriter();
    const payload = buildEscPosReceiptBytes(receipt, paperWidth, openCashDrawer);
    await writer.write(payload);
    writer.releaseLock();
    await port.close();

    return { success: true };
  } catch (err: any) {
    try {
      if (port?.readable || port?.writable) await port.close();
    } catch {}
    return { success: false, error: err?.message || 'Impression Web Serial annulée ou impossible.' };
  }
}
