// Fotky a videa v galerii cesty: rozpoznání videa, limity a příprava souborů k nahrání.
import type { TripPhoto } from '../context/TripContext';
import { prepareImageForUpload } from './image';

// stejné formáty a limit hlídá backend (VideoType, app.storage.max-video-mb)
export const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
export const MAX_VIDEO_MB = 100;
export const MEDIA_ACCEPT = ['image/jpeg', 'image/png', 'image/webp', ...VIDEO_TYPES].join(',');

export class MediaTooLargeError extends Error {}

export const isVideoFile = (file: File) => VIDEO_TYPES.includes(file.type) || /\.(mp4|m4v|webm|mov)$/i.test(file.name);

// video se nahraje beze změny (jen kontrola velikosti), fotka se zmenší a zbaví metadat
export const prepareMediaForUpload = async (file: File): Promise<Blob> => {
  if (isVideoFile(file)) {
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) throw new MediaTooLargeError(file.name);
    return file;
  }
  return prepareImageForUpload(file);
};

// titulní obrázek cesty: první fotka (video se jako obrázek nehodí)
export const coverPhoto = (photos: TripPhoto[]): TripPhoto | null => photos.find((photo) => !photo.video) ?? null;

export const countMedia = (photos: TripPhoto[]) => ({
  photos: photos.filter((photo) => !photo.video).length,
  videos: photos.filter((photo) => photo.video).length,
});
