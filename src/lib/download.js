// Browser-only helpers for blobs fetched with the auth header.
export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// Open in a new tab. The tab is opened synchronously (inside the click) so popup blockers allow it.
export async function previewBlob(fetcher, filename) {
  const tab = window.open("", "_blank");
  try {
    const blob = await fetcher();
    const typed = new Blob([blob], { type: "application/pdf" });
    if (tab) tab.location.href = URL.createObjectURL(typed);
    else saveBlob(typed, filename);
  } catch (e) {
    tab?.close();
    throw e;
  }
}
