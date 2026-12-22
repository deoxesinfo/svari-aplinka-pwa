// Both canonical and rollback builds read up to 50 retained photos.
// Keep quota, read guard and overflow sentinel distinct. No stored records are rewritten.
export const JOB_PHOTO_READ_LIMIT=50;
export const JOB_PHOTO_WRITE_LIMIT=50;
export const JOB_PHOTO_SESSION_LIMIT=30;
export const JOB_PHOTO_OVERFLOW_LIMIT=JOB_PHOTO_READ_LIMIT+1;
export const isSupportedPhotoWriteLimit=value=>value===15||value===50;
