import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function passportUrl(publicId: string) {
  return `${window.location.origin}/p/${publicId}`;
}

/** A real, scannable QR code for the given text. */
export function QR({ text, size = 132 }: { text: string; size?: number }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    QRCode.toDataURL(text, { margin: 1, width: size * 3, color: { dark: "#222222", light: "#ffffff" } }).then(setSrc);
  }, [text, size]);
  return src ? <img src={src} width={size} height={size} alt="QR code for this passport" className="rounded-md" /> : <div style={{ width: size, height: size }} className="rounded-md bg-secondary" />;
}

export async function downloadQr(text: string, name: string) {
  const url = await QRCode.toDataURL(text, { margin: 2, width: 1024, color: { dark: "#222222", light: "#ffffff" } });
  const a = document.createElement("a");
  a.href = url; a.download = `${name}.png`; a.click();
}
