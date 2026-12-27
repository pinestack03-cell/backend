/** Adds viewer hints to PDF URLs: open on page 1, fit width, hide the thumbnail sidebar. */
export function buildDocumentSrc(url: string, isPdf: boolean): string {
  if (!isPdf) return url;
  const [base, existingHash] = url.split('#');
  if (existingHash) return url;
  return `${base}#page=1&view=FitH&navpanes=0`;
}

export function isPdfPath(pathOrUrl?: string | null): boolean {
  if (!pathOrUrl) return false;
  return pathOrUrl.split(/[?#]/)[0].toLowerCase().endsWith('.pdf');
}
