import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Node.js runtime (the default). This used to declare `runtime = 'edge'`,
// which Next 16.5 deprecates and which also forced the logo to be fetched
// over HTTP from the live site on every render. The logo is now read from
// disk, so the image is generated once at build time with no network call.
export const alt = "BioJalisco Species Identifier";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const logo = await readFile(
    join(process.cwd(), "public", "images", "logo.png"),
  );
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "#FFFFFF",
        fontFamily: "serif",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={logoSrc}
        alt=""
        width={340}
        height={340}
        style={{ marginBottom: 32 }}
      />
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          fontSize: 120,
          letterSpacing: "-0.02em",
          lineHeight: 1,
        }}
      >
        <span
          style={{ color: "#C49A20", fontStyle: "italic", fontWeight: 700 }}
        >
          Bio
        </span>
        <span style={{ color: "#1a1810", fontWeight: 700 }}>Jalisco</span>
      </div>
    </div>,
    { ...size },
  );
}
