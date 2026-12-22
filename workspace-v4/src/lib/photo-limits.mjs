// Compatibility release: accept the next release's data before widening writes.
// Keep quota, read guard and overflow sentinel distinct. No stored records are rewritten.
export const JOB_PHOTO_READ_LIMIT=50;
export const JOB_PHOTO_WRITE_LIMIT=15;
export const JOB_PHOTO_OVERFLOW_LIMIT=JOB_PHOTO_READ_LIMIT+1;
export const isSupportedPhotoWriteLimit=value=>value===15||value===50;
