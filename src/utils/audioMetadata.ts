export interface AudioMetadata {
  title?: string;
  artist?: string;
  album?: string;
  coverUrl?: string;
}

const DECODER_LATIN1 = new TextDecoder('iso-8859-1');
const DECODER_UTF16 = new TextDecoder('utf-16');
const DECODER_UTF16BE = new TextDecoder('utf-16be');
const DECODER_UTF8 = new TextDecoder('utf-8');

function decodeTextFrame(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  const encoding = bytes[0];
  const payload = bytes.subarray(1);
  try {
    if (encoding === 0) return DECODER_LATIN1.decode(payload).replace(/\0+$/, '').trim();
    if (encoding === 1) return DECODER_UTF16.decode(payload).replace(/\0+$/, '').trim();
    if (encoding === 2) return DECODER_UTF16BE.decode(payload).replace(/\0+$/, '').trim();
    return DECODER_UTF8.decode(payload).replace(/\0+$/, '').trim();
  } catch {
    return DECODER_UTF8.decode(payload).replace(/\0+$/, '').trim();
  }
}

function findNullTerminator(bytes: Uint8Array, start: number, doubleByte: boolean): number {
  if (!doubleByte) {
    for (let i = start; i < bytes.length; i++) {
      if (bytes[i] === 0) return i;
    }
    return bytes.length;
  }
  for (let i = start; i + 1 < bytes.length; i += 2) {
    if (bytes[i] === 0 && bytes[i + 1] === 0) return i;
  }
  return bytes.length;
}

function parseId3v2(buffer: ArrayBuffer): AudioMetadata {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 10 || bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) {
    return {};
  }

  const version = bytes[3];
  const tagSize =
    ((bytes[6] & 0x7f) << 21) |
    ((bytes[7] & 0x7f) << 14) |
    ((bytes[8] & 0x7f) << 7) |
    (bytes[9] & 0x7f);

  const end = Math.min(bytes.length, 10 + tagSize);
  let offset = 10;

  if ((bytes[5] & 0x40) !== 0 && offset + 4 <= end) {
    const extSize =
      version === 4
        ? ((bytes[offset] & 0x7f) << 21) |
          ((bytes[offset + 1] & 0x7f) << 14) |
          ((bytes[offset + 2] & 0x7f) << 7) |
          (bytes[offset + 3] & 0x7f)
        : (bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3];
    offset += version === 4 ? extSize : extSize + 4;
  }

  const result: AudioMetadata = {};
  const isV2 = version === 2;
  const headerSize = isV2 ? 6 : 10;

  while (offset + headerSize <= end) {
    if (bytes[offset] === 0) break;

    const frameId = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      ...(isV2 ? [] : [bytes[offset + 3]])
    );

    const frameSize = isV2
      ? (bytes[offset + 3] << 16) | (bytes[offset + 4] << 8) | bytes[offset + 5]
      : version === 4
        ? ((bytes[offset + 4] & 0x7f) << 21) |
          ((bytes[offset + 5] & 0x7f) << 14) |
          ((bytes[offset + 6] & 0x7f) << 7) |
          (bytes[offset + 7] & 0x7f)
        : (bytes[offset + 4] << 24) |
          (bytes[offset + 5] << 16) |
          (bytes[offset + 6] << 8) |
          bytes[offset + 7];

    offset += headerSize;
    if (frameSize <= 0 || offset + frameSize > end) break;

    const frameData = bytes.subarray(offset, offset + frameSize);
    offset += frameSize;

    if (frameId === 'TIT2' || frameId === 'TT2') {
      result.title = decodeTextFrame(frameData) || result.title;
    } else if (frameId === 'TPE1' || frameId === 'TP1') {
      result.artist = decodeTextFrame(frameData) || result.artist;
    } else if (frameId === 'TALB' || frameId === 'TAL') {
      result.album = decodeTextFrame(frameData) || result.album;
    } else if ((frameId === 'APIC' || frameId === 'PIC') && !result.coverUrl) {
      try {
        const encoding = frameData[0];
        const doubleByte = encoding === 1 || encoding === 2;
        let mime = 'image/jpeg';
        let cursor = 1;

        if (isV2) {
          const fmt = String.fromCharCode(frameData[1] || 74, frameData[2] || 80, frameData[3] || 71).toLowerCase();
          mime = fmt === 'png' ? 'image/png' : 'image/jpeg';
          cursor = 4;
        } else {
          const mimeEnd = findNullTerminator(frameData, 1, false);
          const rawMime = DECODER_LATIN1.decode(frameData.subarray(1, mimeEnd)).trim();
          if (rawMime.includes('/')) mime = rawMime;
          cursor = mimeEnd + 1;
        }

        cursor += 1;
        const descEnd = findNullTerminator(frameData, cursor, doubleByte);
        const imgStart = descEnd + (doubleByte ? 2 : 1);
        if (imgStart < frameData.length) {
          const imgBytes = frameData.subarray(imgStart);
          result.coverUrl = URL.createObjectURL(new Blob([imgBytes], { type: mime }));
        }
      } catch {}
    }

    if (result.title && result.artist && result.album && result.coverUrl) break;
  }

  return result;
}

function parseFlac(buffer: ArrayBuffer): AudioMetadata {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 8 || bytes[0] !== 0x66 || bytes[1] !== 0x4c || bytes[2] !== 0x61 || bytes[3] !== 0x43) {
    return {};
  }

  const result: AudioMetadata = {};
  let offset = 4;

  while (offset + 4 <= bytes.length) {
    const header = bytes[offset];
    const isLast = (header & 0x80) !== 0;
    const blockType = header & 0x7f;
    const length = (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3];
    offset += 4;
    if (offset + length > bytes.length) break;

    if (blockType === 6 && !result.coverUrl && length > 32) {
      try {
        const view = new DataView(buffer, offset, length);
        let p = 4;
        const mimeLen = view.getUint32(p, false);
        p += 4;
        const mime = DECODER_UTF8.decode(bytes.subarray(offset + p, offset + p + mimeLen)) || 'image/jpeg';
        p += mimeLen;
        const descLen = view.getUint32(p, false);
        p += 4 + descLen + 16;
        const dataLen = view.getUint32(p, false);
        p += 4;
        if (offset + p + dataLen <= bytes.length) {
          const imgBytes = bytes.subarray(offset + p, offset + p + dataLen);
          result.coverUrl = URL.createObjectURL(new Blob([imgBytes], { type: mime }));
        }
      } catch {}
    }

    offset += length;
    if (isLast || result.coverUrl) break;
  }

  return result;
}

export function extractAudioMetadata(buffer?: ArrayBuffer): AudioMetadata {
  if (!buffer || buffer.byteLength < 12) return {};
  const bytes = new Uint8Array(buffer, 0, 4);
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
    return parseId3v2(buffer);
  }
  if (bytes[0] === 0x66 && bytes[1] === 0x4c && bytes[2] === 0x61 && bytes[3] === 0x43) {
    return parseFlac(buffer);
  }
  return {};
}
