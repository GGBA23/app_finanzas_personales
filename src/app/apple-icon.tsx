import { ImageResponse } from "next/og";

// Ícono para "Agregar a inicio" en iOS: la billetera sobre fondo marino, sin esquinas
// redondeadas (iOS aplica su propia máscara).
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const BILLETERA = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<rect width="64" height="64" fill="#0f2230"/>
<rect x="10" y="18" width="40" height="30" rx="7" fill="#3fb6b0"/>
<path d="M14 18l24-7a3 3 0 0 1 4 3v4z" fill="#f28b74"/>
<rect x="36" y="27" width="18" height="12" rx="6" fill="#f2d49b"/>
<circle cx="43" cy="33" r="2.5" fill="#0f2230"/>
</svg>`;

export default function AppleIcon() {
  return new ImageResponse(
    (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        alt=""
        width={180}
        height={180}
        src={`data:image/svg+xml;base64,${Buffer.from(BILLETERA).toString("base64")}`}
      />
    ),
    size,
  );
}
