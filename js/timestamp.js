'use strict';

async function extractMediaCreationTime(file) {
  const SLICE_SIZE = 4 * 1024 * 1024;
  try {
    const headBuf = await file.slice(0, Math.min(file.size, SLICE_SIZE)).arrayBuffer();
    let found = scanBufferForQuickTimeCreation(headBuf);
    if (!found && file.size > SLICE_SIZE) {
      const tailStart = Math.max(0, file.size - SLICE_SIZE);
      const tailBuf = await file.slice(tailStart, file.size).arrayBuffer();
      found = scanBufferForQuickTimeCreation(tailBuf);
    }
    if (found) return found;
  } catch (err) {
    console.warn('QuickTime atom scan fallback:', err);
  }
  return { timestampMs: file.lastModified, source: 'file.lastModified' };
}

function scanBufferForQuickTimeCreation(buffer) {
  const bytes = new Uint8Array(buffer);
  const view  = new DataView(buffer);
  const QT_EPOCH_OFFSET  = 2082844800;
  const MIN_VALID_UNIX_SEC = 946684800;
  let mvhdTimestampMs = null;

  for (let i = 4; i < bytes.length - 24; i++) {
    if (bytes[i] === 0x6D && bytes[i+1] === 0x76 && bytes[i+2] === 0x68 && bytes[i+3] === 0x64) {
      const boxSize = view.getUint32(i - 4, false);
      if (boxSize >= 100 && boxSize <= 256) {
        const version = bytes[i + 4];
        let creationSec = 0;
        if (version === 0) {
          creationSec = view.getUint32(i + 8, false);
        } else if (version === 1 && i + 16 < bytes.length) {
          creationSec = view.getUint32(i + 8, false) * 4294967296 + view.getUint32(i + 12, false);
        }
        const unixSec = creationSec - QT_EPOCH_OFFSET;
        if (unixSec > MIN_VALID_UNIX_SEC && unixSec < 4102444800) {
          mvhdTimestampMs = unixSec * 1000;
          break;
        }
      }
    }
  }

  const marker = [0x63,0x72,0x65,0x61,0x74,0x69,0x6F,0x6E,0x64,0x61,0x74,0x65];
  for (let i = 0; i < bytes.length - 64; i++) {
    let match = true;
    for (let k = 0; k < marker.length; k++) {
      if (bytes[i + k] !== marker[k]) { match = false; break; }
    }
    if (match) {
      const searchEnd = Math.min(bytes.length - 25, i + 512);
      const snippet = new TextDecoder('ascii', { fatal: false }).decode(bytes.subarray(i, searchEnd));
      const isoMatch = snippet.match(/20\d{2}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})/);
      if (isoMatch) {
        const parsed = Date.parse(isoMatch[0]);
        if (!isNaN(parsed)) return { timestampMs: parsed, source: 'QuickTime ISO' };
      }
    }
  }

  if (mvhdTimestampMs !== null) return { timestampMs: mvhdTimestampMs, source: 'mvhd atom' };
  return null;
}
