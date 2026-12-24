import React, { useState } from "react";

const button = {
  display: "block", width: "100%", boxSizing: "border-box", padding: 14,
  marginTop: 12, borderRadius: 12, border: "1px solid #96713A",
  fontSize: 16, fontWeight: 700, textAlign: "center",
  textDecoration: "none", cursor: "pointer",
};



export default function OpenInAppPopup() {
  const { pathname, search, origin } = window.location;
  const [open, setOpen] = useState(
    /android/i.test(navigator.userAgent) &&
      pathname.startsWith("/prodDescription/") &&
      !search.includes("web=1")
  );

  if (!open) return null;

  const fallback = encodeURIComponent(`${origin}${pathname}?web=1`);
  const appLink = `intent://www.pavithrajewels.com${pathname}#Intent;scheme=https;package=com.pavithrajewels;S.browser_fallback_url=${fallback};end`;

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 99999, background: "rgba(0,0,0,.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ background: "#fff", borderRadius: 20, padding: 24, width: "100%", maxWidth: 380, textAlign: "center" }}>
        <h3 style={{ margin: 0 }}>Pavithra Jewels</h3>
        <a href={appLink} style={{ ...button, background: "#96713A", color: "#fff" }}>Open in App</a>
        <button onClick={() => setOpen(false)} style={{ ...button, background: "#fff", color: "#96713A" }}>Continue on Website</button>
      </div>
    </div>
  );
}
