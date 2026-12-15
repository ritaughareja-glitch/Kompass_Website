import { getCachedDriveToken, reconnectGoogleDrive } from './firebase';

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  iconLink?: string;
  thumbnailLink?: string;
}

async function requireDriveToken(): Promise<string> {
  const existing = getCachedDriveToken();
  if (existing) return existing;
  return reconnectGoogleDrive();
}

export async function listDriveArtworkFiles(queryText = ''): Promise<DriveFileItem[]> {
  const token = await requireDriveToken();
  const mimeFilter =
    "(mimeType='image/png' or mimeType='image/jpeg' or mimeType='image/svg+xml' or mimeType='application/pdf')";
  const safeSearch = queryText.trim().replace(/'/g, "\\'");
  const q = safeSearch
    ? `trashed=false and ${mimeFilter} and name contains '${safeSearch}'`
    : `trashed=false and ${mimeFilter}`;

  const params = new URLSearchParams({
    q,
    pageSize: '25',
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink,iconLink,thumbnailLink)',
  });

  const resp = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (resp.status === 401) {
    throw new Error('Google Drive session expired. Please reconnect Google Drive.');
  }
  if (!resp.ok) {
    throw new Error('Unable to list files from Google Drive.');
  }
  const data = (await resp.json()) as { files?: DriveFileItem[] };
  return data.files ?? [];
}

export async function uploadBlobToDrive(
  blob: Blob,
  fileName: string,
  mimeType: string,
): Promise<DriveFileItem> {
  const token = await requireDriveToken();

  const metadata = {
    name: fileName,
    mimeType,
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', blob, fileName);

  const resp = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,webViewLink,modifiedTime',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    },
  );

  if (resp.status === 401) {
    throw new Error('Google Drive session expired. Please reconnect Google Drive.');
  }
  if (!resp.ok) {
    throw new Error('Failed to upload file to Google Drive.');
  }
  return (await resp.json()) as DriveFileItem;
}

export async function downloadDriveFileAsDataUrl(fileId: string): Promise<string> {
  const token = await requireDriveToken();
  const resp = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  if (!resp.ok) {
    throw new Error('Unable to fetch artwork preview from Google Drive.');
  }
  const blob = await resp.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read Drive file data.'));
    reader.readAsDataURL(blob);
  });
}

export async function deleteDriveFile(fileId: string): Promise<void> {
  const token = await requireDriveToken();
  const resp = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) {
    throw new Error('Unable to remove file from Google Drive.');
  }
}
