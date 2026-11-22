/** A decoded picture: `rgba` is `width * height * 4` bytes, row by row. */
export type Bitmap = { readonly width: number; readonly height: number; readonly rgba: Uint8Array };

const LENGTH_BASE = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131,
  163, 195, 227, 258,
];
const LENGTH_EXTRA = [
  0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
];
const DIST_BASE = [
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049,
  3073, 4097, 6145, 8193, 12289, 16385, 24577,
];
const DIST_EXTRA = [
  0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13,
];
const CODE_LENGTH_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

/** Canonical Huffman table: for each code length, the first code and where its symbols start. */
type Huffman = { readonly counts: Uint16Array; readonly symbols: Uint16Array };

const buildHuffman = (lengths: ArrayLike<number>): Huffman => {
  const counts = new Uint16Array(16);
  for (let i = 0; i < lengths.length; i++) {
    counts[lengths[i] as number]!++;
  }
  counts[0] = 0;
  const offsets = new Uint16Array(16);
  for (let len = 1; len < 15; len++) {
    offsets[len + 1] = (offsets[len] as number) + (counts[len] as number);
  }
  const symbols = new Uint16Array(lengths.length);
  for (let sym = 0; sym < lengths.length; sym++) {
    const len = lengths[sym] as number;
    if (len !== 0) {
      symbols[offsets[len]!++] = sym;
    }
  }
  return { counts, symbols };
};

const FIXED_LITERALS = buildHuffman([
  ...new Array<number>(144).fill(8),
  ...new Array<number>(112).fill(9),
  ...new Array<number>(24).fill(7),
  ...new Array<number>(8).fill(8),
]);
const FIXED_DISTANCES = buildHuffman(new Array<number>(30).fill(5));

class Bits {
  private pos: number;
  private bitBuf = 0;
  private bitCount = 0;
  constructor(
    private readonly data: Uint8Array,
    start: number,
  ) {
    this.pos = start;
  }
  bit(): number {
    if (this.bitCount === 0) {
      if (this.pos >= this.data.length) {
        throw new Error('png: truncated deflate stream');
      }
      this.bitBuf = this.data[this.pos++] as number;
      this.bitCount = 8;
    }
    const b = this.bitBuf & 1;
    this.bitBuf >>= 1;
    this.bitCount--;
    return b;
  }
  bits(n: number): number {
    let v = 0;
    for (let i = 0; i < n; i++) {
      v |= this.bit() << i;
    }
    return v;
  }
  alignToByte() {
    this.bitCount = 0;
  }
  bytes(n: number): Uint8Array {
    if (this.pos + n > this.data.length) {
      throw new Error('png: truncated stored block');
    }
    const out = this.data.subarray(this.pos, this.pos + n);
    this.pos += n;
    return out;
  }
  decode(h: Huffman): number {
    let code = 0;
    let first = 0;
    let index = 0;
    for (let len = 1; len < 16; len++) {
      code |= this.bit();
      const count = h.counts[len] as number;
      if (code - count < first) {
        return h.symbols[index + (code - first)] as number;
      }
      index += count;
      first = (first + count) << 1;
      code <<= 1;
    }
    throw new Error('png: bad huffman code');
  }
}

class Output {
  buf: Uint8Array;
  length = 0;
  constructor(sizeHint: number) {
    this.buf = new Uint8Array(Math.max(1024, sizeHint));
  }
  private reserve(extra: number) {
    if (this.length + extra <= this.buf.length) {
      return;
    }
    const next = new Uint8Array(Math.max(this.buf.length * 2, this.length + extra));
    next.set(this.buf);
    this.buf = next;
  }
  push(byte: number) {
    this.reserve(1);
    this.buf[this.length++] = byte;
  }
  pushAll(bytes: Uint8Array) {
    this.reserve(bytes.length);
    this.buf.set(bytes, this.length);
    this.length += bytes.length;
  }
  copyBack(distance: number, count: number) {
    if (distance > this.length) {
      throw new Error('png: bad back-reference');
    }
    this.reserve(count);
    for (let i = 0; i < count; i++) {
      this.buf[this.length] = this.buf[this.length - distance] as number;
      this.length++;
    }
  }
}

const readDynamicTables = (bits: Bits): { literals: Huffman; distances: Huffman } => {
  const hlit = bits.bits(5) + 257;
  const hdist = bits.bits(5) + 1;
  const hclen = bits.bits(4) + 4;
  const codeLengths = new Array<number>(19).fill(0);
  for (let i = 0; i < hclen; i++) {
    codeLengths[CODE_LENGTH_ORDER[i] as number] = bits.bits(3);
  }
  const lengthCode = buildHuffman(codeLengths);
  const lengths: number[] = [];
  while (lengths.length < hlit + hdist) {
    const sym = bits.decode(lengthCode);
    if (sym < 16) {
      lengths.push(sym);
    } else if (sym === 16) {
      const prev = lengths[lengths.length - 1];
      if (prev === undefined) {
        throw new Error('png: repeat with no previous length');
      }
      for (let n = 3 + bits.bits(2); n > 0; n--) {
        lengths.push(prev);
      }
    } else if (sym === 17) {
      for (let n = 3 + bits.bits(3); n > 0; n--) {
        lengths.push(0);
      }
    } else {
      for (let n = 11 + bits.bits(7); n > 0; n--) {
        lengths.push(0);
      }
    }
  }
  return {
    literals: buildHuffman(lengths.slice(0, hlit)),
    distances: buildHuffman(lengths.slice(hlit, hlit + hdist)),
  };
};

/** Inflates a zlib stream (RFC 1950 header, RFC 1951 deflate: stored, fixed and dynamic blocks). */
export const inflateZlib = (data: Uint8Array, sizeHint = 0): Uint8Array => {
  if (data.length < 2 || ((data[0] as number) & 0x0f) !== 8) {
    throw new Error('png: not a zlib stream');
  }
  const bits = new Bits(data, 2);
  const out = new Output(sizeHint);
  for (let last = false; !last;) {
    last = bits.bit() === 1;
    const type = bits.bits(2);
    if (type === 0) {
      bits.alignToByte();
      const header = bits.bytes(4);
      const len = (header[0] as number) | ((header[1] as number) << 8);
      out.pushAll(bits.bytes(len));
      continue;
    }
    if (type === 3) {
      throw new Error('png: bad deflate block type');
    }
    const { literals, distances } =
      type === 1
        ? { literals: FIXED_LITERALS, distances: FIXED_DISTANCES }
        : readDynamicTables(bits);
    for (;;) {
      const sym = bits.decode(literals);
      if (sym < 256) {
        out.push(sym);
      } else if (sym === 256) {
        break;
      } else {
        const li = sym - 257;
        if (li >= LENGTH_BASE.length) {
          throw new Error('png: bad length symbol');
        }
        const length = (LENGTH_BASE[li] as number) + bits.bits(LENGTH_EXTRA[li] as number);
        const di = bits.decode(distances);
        if (di >= DIST_BASE.length) {
          throw new Error('png: bad distance symbol');
        }
        out.copyBack((DIST_BASE[di] as number) + bits.bits(DIST_EXTRA[di] as number), length);
      }
    }
  }
  return out.buf.subarray(0, out.length);
};

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const u32 = (b: Uint8Array, at: number) =>
  (((b[at] as number) << 24) |
    ((b[at + 1] as number) << 16) |
    ((b[at + 2] as number) << 8) |
    (b[at + 3] as number)) >>>
  0;

const paeth = (a: number, b: number, c: number) => {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
};

/** Reverses PNG row filters in place. `raw` is `height` rows of one filter byte plus `stride` bytes. */
const unfilter = (raw: Uint8Array, width: number, height: number, bpp: number): Uint8Array => {
  const stride = width * bpp;
  const out = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)] as number;
    const src = y * (stride + 1) + 1;
    const row = y * stride;
    for (let x = 0; x < stride; x++) {
      const cur = raw[src + x] as number;
      const left = x >= bpp ? (out[row + x - bpp] as number) : 0;
      const up = y > 0 ? (out[row - stride + x] as number) : 0;
      const upLeft = y > 0 && x >= bpp ? (out[row - stride + x - bpp] as number) : 0;
      let v: number;
      switch (filter) {
        case 0:
          v = cur;
          break;
        case 1:
          v = cur + left;
          break;
        case 2:
          v = cur + up;
          break;
        case 3:
          v = cur + ((left + up) >> 1);
          break;
        case 4:
          v = cur + paeth(left, up, upLeft);
          break;
        default:
          throw new Error(`png: bad filter ${filter}`);
      }
      out[row + x] = v & 0xff;
    }
  }
  return out;
};

/** Decodes an 8-bit RGBA or RGB, non-interlaced PNG: what @napi-rs/canvas writes. */
export const decodePng = (bytes: Uint8Array): Bitmap => {
  if (bytes.length < 8 || SIGNATURE.some((v, i) => bytes[i] !== v)) {
    throw new Error('png: bad signature');
  }
  let width = 0;
  let height = 0;
  let channels = 0;
  const idat: Uint8Array[] = [];
  for (let pos = 8; pos + 8 <= bytes.length;) {
    const length = u32(bytes, pos);
    const type = String.fromCharCode(...bytes.subarray(pos + 4, pos + 8));
    const body = bytes.subarray(pos + 8, pos + 8 + length);
    pos += 12 + length;
    if (type === 'IHDR') {
      width = u32(body, 0);
      height = u32(body, 4);
      const depth = body[8];
      const colorType = body[9];
      const interlace = body[12];
      if (depth !== 8 || (colorType !== 6 && colorType !== 2) || interlace !== 0) {
        throw new Error(
          `png: unsupported format (depth ${depth}, color ${colorType}, interlace ${interlace})`,
        );
      }
      channels = colorType === 6 ? 4 : 3;
    } else if (type === 'IDAT') {
      idat.push(body);
    } else if (type === 'IEND') {
      break;
    }
  }
  if (width === 0 || height === 0 || idat.length === 0) {
    throw new Error('png: missing header or data');
  }
  const joined = new Uint8Array(idat.reduce((n, c) => n + c.length, 0));
  idat.reduce((at, c) => (joined.set(c, at), at + c.length), 0);
  const raw = inflateZlib(joined, (width * channels + 1) * height);
  if (raw.length < (width * channels + 1) * height) {
    throw new Error('png: not enough pixel data');
  }
  const pixels = unfilter(raw, width, height, channels);
  if (channels === 4) {
    return { width, height, rgba: pixels };
  }
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    rgba[i * 4] = pixels[i * 3] as number;
    rgba[i * 4 + 1] = pixels[i * 3 + 1] as number;
    rgba[i * 4 + 2] = pixels[i * 3 + 2] as number;
    rgba[i * 4 + 3] = 255;
  }
  return { width, height, rgba };
};
