import { useEffect, useState } from "react";
import { attachments } from "../../api/endpoints.js";

// Images are behind auth, so they are fetched with the token and shown from a blob URL.
export default function AuthImage({ url, alt, className = "" }) {
  const [src, setSrc] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true, objectUrl = null;
    setSrc(null); setFailed(false);
    attachments.blob(url)
      .then((b) => { if (live) { objectUrl = URL.createObjectURL(b); setSrc(objectUrl); } })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [url]);
  if (failed) return <div className={`grid place-items-center bg-canvas text-[12px] text-muted ${className}`}>Image unavailable</div>;
  if (!src) return <div aria-hidden="true" className={`animate-pulse bg-line/70 ${className}`} />;
  return <img src={src} alt={alt} className={className} />;
}
