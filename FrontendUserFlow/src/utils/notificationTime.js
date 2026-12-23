export function formatNotificationTime(dateString) {
  if (!dateString) return "Just now";

  const rawStr = String(dateString).trim();
  if (!rawStr) return "Just now";

  let dateStrZ = rawStr;
  if (!dateStrZ.endsWith("Z") && !dateStrZ.includes("+") && !dateStrZ.includes("-", 10)) {
    dateStrZ += "Z";
  }

  const dateZ = new Date(dateStrZ);
  const dateLocal = new Date(rawStr.replace("Z", ""));

  const now = Date.now();
  const timeZ = dateZ.getTime();
  const timeLocal = dateLocal.getTime();

  let diffMsZ = !isNaN(timeZ) ? now - timeZ : Infinity;
  let diffMsLocal = !isNaN(timeLocal) ? now - timeLocal : Infinity;

  let diffMs = diffMsZ;
  let selectedDate = dateZ;
  if (Math.abs(diffMsLocal) < Math.abs(diffMsZ)) {
    diffMs = diffMsLocal;
    selectedDate = dateLocal;
  }

  if (diffMs < 120000) {
    return "Just now";
  }

  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 60) {
    return `${minutes} ${minutes === 1 ? "min" : "mins"} ago`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  }

  const days = Math.floor(hours / 24);
  if (days < 7) {
    return `${days} day${days === 1 ? "" : "s"} ago`;
  }

  const targetDate = !isNaN(selectedDate.getTime()) ? selectedDate : new Date(rawStr);
  return targetDate.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatNotificationReceivedTime(dateString, options) {
  if (!dateString) return "";

  const rawStr = String(dateString).trim();
  if (!rawStr) return "";

  let normalized = rawStr.includes(" ") && !rawStr.includes("T")
    ? rawStr.replace(" ", "T")
    : rawStr;

  if (!normalized.endsWith("Z") && !normalized.includes("+") && !normalized.includes("-", 10)) {
    normalized += "Z";
  }

  const date = new Date(normalized);
  if (isNaN(date.getTime())) {
    const fallbackDate = new Date(rawStr);
    return isNaN(fallbackDate.getTime()) ? rawStr : fallbackDate.toLocaleString(undefined, options);
  }

  return date.toLocaleString(undefined, options);
}
