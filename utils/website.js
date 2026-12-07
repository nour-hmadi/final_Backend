// A teacher's website: empty, or a full http(s) address.
// Returns the cleaned address, "" to remove it, or null when it isn't a safe web address.
// ("javascript:…" is refused: as a link, it would run code in the visitor's browser.)
const checkWebsite = (value) => {
  const text = String(value ?? "").trim();
  if (!text) return "";
  if (text.length > 300) return null;
  try {
    const url = new URL(text);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
};

export const WEBSITE_ERROR = "The website must be a full address starting with https://";
export default checkWebsite;
