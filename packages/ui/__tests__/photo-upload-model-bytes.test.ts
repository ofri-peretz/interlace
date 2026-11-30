/**
 * photo-upload-model: the edges of every rule. Bytes are built by hand, one field at a
 * time, so a changed offset, mask, comparison or marker changes a result.
 */
import { describe, expect, it } from "vitest";

import {
  DEFAULT_ACCEPT,
  DEFAULT_ERROR_TEXT,
  PhotoUploadError,
  aspectAfter,
  announcements,
  formatBytes,
  initialCrop,
  orientedSize,
  planIntake,
  planProcessing,
  readHeader,
  reduce,
  sniffImage,
  stripMetadata,
  zoomRect,
  type PhotoHeader,
  type PhotoItem,
  type PhotoStatus,
} from "../src/patterns/photo-upload-model.js";

const A = (s: string) => Array.from(s, (c) => c.charCodeAt(0));
const be16 = (n: number) => [(n >> 8) & 255, n & 255];
const le16 = (n: number) => [n & 255, (n >> 8) & 255];
const be32 = (n: number) => [
  (n >>> 24) & 255,
  (n >>> 16) & 255,
  (n >>> 8) & 255,
  n & 255,
];
const le32 = (n: number) => [
  n & 255,
  (n >>> 8) & 255,
  (n >>> 16) & 255,
  (n >>> 24) & 255,
];
const le24 = (n: number) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255];
const bytes = (...parts: number[][]) => Uint8Array.from(parts.flat());

/* ------------------------------------------------------------------ TIFF */

const u16x = (n: number, le: boolean) => (le ? le16(n) : be16(n));
const u32x = (n: number, le: boolean) => (le ? le32(n) : be32(n));
const entry = (tag: number, value: number, le: boolean) => [
  ...u16x(tag, le),
  ...u16x(3, le),
  ...u32x(1, le),
  ...u16x(value, le),
  0,
  0,
];
const ifd = (entries: [number, number][], next: number, le: boolean) => [
  ...u16x(entries.length, le),
  ...entries.flatMap(([t, v]) => entry(t, v, le)),
  ...u32x(next, le),
];
const tiff = (entries: [number, number][], next = 0, le = false) => [
  ...A(le ? "II" : "MM"),
  ...u16x(0x2a, le),
  ...u32x(8, le),
  ...ifd(entries, next, le),
];
const ORIENTATION = 0x0112;
const GPS = 0x8825;
const FILLER = 0x0100;

/* ------------------------------------------------------------------ JPEG */

const seg = (marker: number, payload: number[]) => [
  0xff,
  marker,
  ...be16(payload.length + 2),
  ...payload,
];
const sof = (w = 800, h = 600, marker = 0xc0) =>
  seg(marker, [8, ...be16(h), ...be16(w), 1, 1, 0x11, 0]);
const jpegOf = (...parts: number[][]) => bytes([0xff, 0xd8], ...parts);
const exifSeg = (t: number[]) => seg(0xe1, [...A("Exif\0\0"), ...t]);
const sos = seg(0xda, [1, 1, 0, 0, 63, 0]);
const header = (
  b: Uint8Array,
  type: "image/jpeg" | "image/png" | "image/webp" = "image/jpeg",
) => readHeader(b, type);

/* ------------------------------------------------------------------- PNG */

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const chunk = (type: string, data: number[], crc = [0, 0, 0, 0]) => [
  ...be32(data.length),
  ...A(type),
  ...data,
  ...crc,
];
const ihdr = (w = 800, h = 600, colour = 2) =>
  chunk("IHDR", [...be32(w), ...be32(h), 8, colour, 0, 0, 0]);
const pngOf = (
  chunks: number[][],
  o: { w?: number; h?: number; colour?: number } = {},
) => bytes(PNG_SIG, ihdr(o.w, o.h, o.colour), ...chunks);

/* ------------------------------------------------------------------ WebP */

const wchunk = (type: string, data: number[]) => [
  ...A(type),
  ...le32(data.length),
  ...data,
  ...(data.length % 2 ? [0] : []),
];
const riff = (...chunks: number[][]) => {
  const body = chunks.flat();
  return bytes(A("RIFF"), le32(body.length + 4), A("WEBP"), body);
};
const vp8x = (w: number, h: number, flags = 0) =>
  wchunk("VP8X", [flags, 0, 0, 0, ...le24(w - 1), ...le24(h - 1)]);
const vp8 = (w: number, h: number, first = 0) =>
  wchunk("VP8 ", [first, 0, 0, 0x9d, 0x01, 0x2a, ...le16(w), ...le16(h)]);
const vp8l = (bits: number, signature = 0x2f) =>
  wchunk("VP8L", [signature, ...le32(bits)]);

/* ----------------------------------------------------------------- sniff */

describe("sniffImage at its edges", () => {
  it("accepts a signature that fills the whole input", () => {
    expect(sniffImage(Uint8Array.of(0xff, 0xd8, 0xff))).toBe("image/jpeg");
    expect(sniffImage(Uint8Array.from(PNG_SIG))).toBe("image/png");
    expect(sniffImage(bytes(A("RIFF"), [0, 0, 0, 0], A("WEBP")))).toBe(
      "image/webp",
    );
  });

  it("wants every signature byte, not any of them", () => {
    expect(sniffImage(Uint8Array.of(0xff, 0xd8, 0x00))).toBeNull();
    expect(sniffImage(Uint8Array.of(0x00, 0xd8, 0xff))).toBeNull();
    expect(
      sniffImage(Uint8Array.from([...PNG_SIG.slice(0, 7), 0x0b])),
    ).toBeNull();
    expect(sniffImage(Uint8Array.from([0x88, ...PNG_SIG.slice(1)]))).toBeNull();
  });

  it("wants both RIFF and WEBP", () => {
    expect(sniffImage(bytes(A("RIFF"), [0, 0, 0, 0], A("WAVE")))).toBeNull();
    expect(sniffImage(bytes(A("RIFX"), [0, 0, 0, 0], A("WEBP")))).toBeNull();
  });

  it("wants both ftyp and an avif brand within the first 32 bytes", () => {
    const ftyp = (rest: string) => bytes([0, 0, 0, 0x20], A("ftyp"), A(rest));
    expect(sniffImage(ftyp("avif"))).toBe("image/avif");
    expect(sniffImage(ftyp("avis"))).toBe("image/avif");
    expect(sniffImage(ftyp("heic"))).toBeNull();
    expect(sniffImage(bytes([0, 0, 0, 0x20], A("free"), A("avif")))).toBeNull();
    // the brand sits in the compatible list, 24 bytes after the major brand's start
    expect(
      sniffImage(ftyp("mif1" + "\0\0\0\0" + "heic" + "msf1" + "avif")),
    ).toBe("image/avif");
  });
});

/* ------------------------------------------------------------------ JPEG */

describe("JPEG header", () => {
  it("reports a plain JPEG with every field", () => {
    expect(header(jpegOf(sof(321, 123)))).toEqual({
      type: "image/jpeg",
      width: 321,
      height: 123,
      orientation: 1,
      hasAlpha: false,
      metadata: [],
    });
  });

  it("refuses bytes that do not start with the JPEG marker", () => {
    expect(header(bytes([0, 0], sof()))).toBeNull();
    expect(header(bytes([0xff, 0x00], sof()))).toBeNull();
  });

  it("reads the size from every start-of-frame marker but DHT, JPG and DAC", () => {
    for (const m of [
      0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce,
      0xcf,
    ]) {
      expect(header(jpegOf(sof(30, 20, m)))?.width).toBe(30);
    }
    for (const m of [0xc4, 0xc8, 0xcc, 0xbf, 0xd0]) {
      expect(
        header(jpegOf(seg(m, [8, 0, 20, 0, 30, 1, 1, 0x11, 0]))),
      ).toBeNull();
    }
  });

  it("stops reading at the start of scan", () => {
    const afterScan = jpegOf(sof(), sos, seg(0xfe, A("late")), sof(1, 1));
    expect(header(afterScan)).toMatchObject({
      width: 800,
      height: 600,
      metadata: [],
    });
    expect(stripMetadata(afterScan, "image/jpeg").removed).toEqual([]);
  });

  it("steps over stand-alone markers that carry no length", () => {
    for (const m of [0xd8, 0xd0, 0xd1, 0xd3, 0xd5, 0xd7, 0x01]) {
      const b = jpegOf(sof(), [0xff, m], seg(0xfe, []));
      expect(header(b)?.metadata, `marker ${m.toString(16)}`).toEqual(["text"]);
    }
    expect(
      header(jpegOf(sof(), [0xff, 0xd9, 0, 0], seg(0xfe, [])))?.metadata,
    ).toEqual([]);
  });

  it("skips fill bytes before a marker", () => {
    expect(header(jpegOf(sof(), [0xff], seg(0xfe, [])))?.metadata).toEqual([
      "text",
    ]);
  });

  it("does not look at bytes that are not a marker", () => {
    expect(header(jpegOf(sof(), [0x12], seg(0xfe, [])))?.metadata).toEqual([]);
    expect(header(jpegOf(sof(), [0x12, 0xfe, 0x00, 0x02]))?.metadata).toEqual(
      [],
    );
  });

  it("reads a segment that ends the file exactly, of the smallest legal size", () => {
    const b = jpegOf(sof(), [0xff, 0xfe, 0x00, 0x02]);
    expect(header(b)?.metadata).toEqual(["text"]);
    expect(stripMetadata(b, "image/jpeg").bytes).toHaveLength(b.length - 4);
  });

  it("stops at a segment whose length is below 2 or runs past the end", () => {
    expect(
      header(jpegOf(sof(), [0xff, 0xfe, 0, 0], seg(0xfe, [])))?.metadata,
    ).toEqual([]);
    expect(
      header(jpegOf(sof(), [0xff, 0xfe, 0, 1], seg(0xfe, [])))?.metadata,
    ).toEqual([]);
    expect(header(jpegOf(sof(), [0xff, 0xfe, 0, 9, 1, 2]))?.metadata).toEqual(
      [],
    );
  });

  it("names an APP1 block only when it is Exif or XMP", () => {
    const other = jpegOf(sof(), seg(0xe1, A("hello world, not metadata")));
    expect(header(other)?.metadata).toEqual([]);
    expect(stripMetadata(other, "image/jpeg").removed).toEqual([]);
    const xmp = jpegOf(
      sof(),
      seg(0xe1, A("http://ns.adobe.com/xap/1.0/\0<x/>")),
    );
    expect(header(xmp)?.metadata).toEqual(["xmp"]);
    const near = jpegOf(
      sof(),
      seg(0xe1, A("http://ns.adobe.com/xap/1.1/\0<x/>")),
    );
    expect(header(near)?.metadata).toEqual([]);
  });

  it("names IPTC and comments, in a fixed order", () => {
    const b = jpegOf(
      sof(),
      seg(0xfe, A("c")),
      seg(0xed, A("i")),
      seg(0xe1, [...A("http://ns.adobe.com/xap/1.0/\0")]),
    );
    expect(header(b)?.metadata).toEqual(["xmp", "iptc", "text"]);
  });
});

describe("Exif block", () => {
  const orientationOf = (t: number[]) => header(jpegOf(exifSeg(t), sof()));

  it("reads orientation in either byte order, with GPS and a thumbnail", () => {
    for (const le of [false, true]) {
      const ifd1At = 8 + 2 + 2 * 12 + 4;
      const t = [
        ...tiff(
          [
            [ORIENTATION, 6],
            [GPS, 0],
          ],
          ifd1At,
          le,
        ),
        ...ifd(
          [
            [ORIENTATION, 8],
            [GPS, 0],
          ],
          0,
          le,
        ),
      ];
      expect(orientationOf(t)).toMatchObject({
        orientation: 6,
        metadata: ["exif", "gps", "thumbnail"],
      });
    }
  });

  it("does not take orientation or GPS from the thumbnail directory", () => {
    const ifd1At = 8 + 2 + 12 + 4;
    const t = [
      ...tiff([[FILLER, 0]], ifd1At),
      ...ifd(
        [
          [ORIENTATION, 8],
          [GPS, 0],
        ],
        0,
        false,
      ),
    ];
    expect(orientationOf(t)).toMatchObject({
      orientation: 1,
      metadata: ["exif", "thumbnail"],
    });
  });

  it("reads orientation from the first entry and ignores the value of other tags", () => {
    expect(orientationOf(tiff([[ORIENTATION, 6]]))?.orientation).toBe(6);
    expect(
      orientationOf(
        tiff([
          [ORIENTATION, 6],
          [FILLER, 3],
        ]),
      )?.orientation,
    ).toBe(6);
    expect(
      orientationOf(
        tiff([
          [FILLER, 3],
          [ORIENTATION, 5],
          [GPS, 7],
        ]),
      )?.orientation,
    ).toBe(5);
  });

  it("keeps 1..8 and resets everything else to 1", () => {
    for (const v of [1, 2, 3, 4, 5, 6, 7, 8])
      expect(orientationOf(tiff([[ORIENTATION, v]]))?.orientation).toBe(v);
    for (const v of [0, 9, 300])
      expect(orientationOf(tiff([[ORIENTATION, v]]))?.orientation).toBe(1);
  });

  it("reads an entry that ends the block exactly, and a next pointer that does the same", () => {
    const noNext = [
      ...A("MM"),
      ...be16(0x2a),
      ...be32(8),
      ...be16(1),
      ...entry(ORIENTATION, 6, false),
    ];
    expect(orientationOf(noNext)).toMatchObject({
      orientation: 6,
      metadata: ["exif"],
    });
    const nextAtEnd = tiff([[FILLER, 0]], 99);
    expect(orientationOf(nextAtEnd)?.metadata).toEqual(["exif", "thumbnail"]);
  });

  it("does not read past the entry count", () => {
    // one entry, then a next pointer and eight more bytes that would read as a second entry
    const t = [...tiff([[FILLER, 0]], 0x01120003), 0, 0, 0, 1, 0, 6, 0, 0];
    expect(orientationOf(t)).toMatchObject({
      orientation: 1,
      metadata: ["exif", "thumbnail"],
    });
  });

  it("does not read an unknown byte order", () => {
    const t = [
      ...A("XX"),
      ...be16(0x2a),
      ...be32(8),
      ...ifd(
        [
          [ORIENTATION, 6],
          [GPS, 0],
        ],
        0,
        false,
      ),
    ];
    expect(orientationOf(t)).toMatchObject({
      orientation: 1,
      metadata: ["exif"],
    });
  });

  it("does not read a block shorter than a header", () => {
    expect(orientationOf([...A("MM"), 0, 0x2a])).toMatchObject({
      orientation: 1,
      metadata: ["exif"],
    });
    expect(orientationOf([])).toMatchObject({
      orientation: 1,
      metadata: ["exif"],
    });
  });

  it("refuses a directory offset that points into the header", () => {
    // offset 6: the count reads from the offset field itself, then the "entries" follow
    const t = [
      ...A("MM"),
      ...be16(0x2a),
      ...be32(6),
      ...entry(ORIENTATION, 6, false),
      ...entry(FILLER, 0, false),
      ...entry(FILLER, 0, false),
      ...entry(FILLER, 0, false),
      ...entry(FILLER, 0, false),
      ...entry(FILLER, 0, false),
      0,
      0,
      0,
      0,
    ];
    expect(orientationOf(t)).toMatchObject({
      orientation: 1,
      metadata: ["exif"],
    });
  });

  it("does not read a directory that lies past the end of the block, even when bytes follow", () => {
    const exif = tiff([], 0).slice(0, 8);
    exif.splice(4, 4, ...be32(20));
    const b = pngOf([
      chunk("eXIf", exif, [0, 0, 0, 0]),
      chunk("zzzz", [...be16(1), ...entry(ORIENTATION, 6, false), 0, 0, 0, 0]),
    ]);
    // IFD0 offset 20: after the 8-byte block come 4 bytes of CRC and the next chunk's 8-byte header
    expect(header(b, "image/png")).toMatchObject({
      orientation: 1,
      metadata: ["exif"],
    });
  });

  it("does not read an entry that is cut off by the end of the block", () => {
    const block = [
      ...A("MM"),
      ...be16(0x2a),
      ...be32(8),
      ...be16(2),
      ...entry(FILLER, 0, false),
    ];
    // the missing second entry would be the CRC and the next chunk header: tag 0x0112, orientation 6
    const b = pngOf([
      chunk("eXIf", block, [0x01, 0x12, 0x00, 0x03]),
      [...be32(1), 0, 6, 0, 0, 9, 0, 0, 0, 0],
    ]);
    expect(header(b, "image/png")).toMatchObject({
      orientation: 1,
      metadata: ["exif"],
    });
  });
});

/* ------------------------------------------------------------------- PNG */

describe("PNG header", () => {
  it("reports a plain PNG with every field, using all four size bytes", () => {
    expect(
      header(
        pngOf([chunk("IDAT", [1])], { w: 0x81020304, h: 0x05060708 }),
        "image/png",
      ),
    ).toEqual({
      type: "image/png",
      width: 0x81020304,
      height: 0x05060708,
      orientation: 1,
      hasAlpha: false,
      metadata: [],
    });
  });

  it("needs the signature, the header chunk and 33 bytes", () => {
    const plain = pngOf([]);
    expect(plain).toHaveLength(33);
    expect(header(plain, "image/png")?.width).toBe(800);
    expect(header(plain.subarray(0, 32), "image/png")).toBeNull();
    const badSig = Uint8Array.from(plain);
    badSig[0] = 0x88;
    expect(header(badSig, "image/png")).toBeNull();
    const longBad = pngOf([chunk("IDAT", [1, 2, 3])]);
    longBad[1] = 0x51;
    expect(header(longBad, "image/png")).toBeNull();
    const noIhdr = Uint8Array.from(plain);
    noIhdr[12] = 0x58;
    expect(header(noIhdr, "image/png")).toBeNull();
  });

  it("knows alpha from the colour type: grey+alpha and RGBA only", () => {
    const alpha = (colour: number) =>
      header(pngOf([], { colour }), "image/png")?.hasAlpha;
    expect([0, 1, 2, 3, 5, 7].map(alpha)).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(alpha(4)).toBe(true);
    expect(alpha(6)).toBe(true);
    expect(header(pngOf([chunk("tRNS", [0])]), "image/png")?.hasAlpha).toBe(
      true,
    );
  });

  it("reads orientation from an eXIf chunk", () => {
    const b = pngOf([chunk("eXIf", tiff([[ORIENTATION, 6]]))]);
    expect(header(b, "image/png")).toMatchObject({
      orientation: 6,
      metadata: ["exif"],
    });
  });

  it("names each kind of text chunk, even an empty one that ends the file", () => {
    for (const type of ["tEXt", "zTXt", "tIME"]) {
      expect(
        header(pngOf([chunk(type, [])]), "image/png")?.metadata,
        type,
      ).toEqual(["text"]);
      expect(
        header(pngOf([chunk(type, [1, 2, 3])]), "image/png")?.metadata,
        type,
      ).toEqual(["text"]);
    }
    expect(
      header(pngOf([chunk("iCCP", [1, 2])]), "image/png")?.metadata,
    ).toEqual([]);
  });

  it("stops at IEND and at a chunk that runs past the end", () => {
    const afterEnd = pngOf([
      chunk("IDAT", [1]),
      chunk("IEND", []),
      chunk("tEXt", [1]),
    ]);
    expect(header(afterEnd, "image/png")?.metadata).toEqual([]);
    expect(stripMetadata(afterEnd, "image/png").removed).toEqual([]);
    const cut = pngOf([chunk("IDAT", [1]), [...be32(100), ...A("tEXt"), 1, 2]]);
    expect(header(cut, "image/png")?.metadata).toEqual([]);
    expect(stripMetadata(cut, "image/png").bytes).toEqual(cut);
  });

  it("cuts exactly the chunks it names, keeping the rest in place", () => {
    const idat = chunk("IDAT", [1, 2, 3]);
    const b = pngOf([
      chunk("tEXt", [1]),
      idat,
      chunk("tIME", []),
      chunk("IEND", []),
    ]);
    const r = stripMetadata(b, "image/png");
    expect(r.removed).toEqual(["text"]);
    expect(Array.from(r.bytes)).toEqual([
      ...PNG_SIG,
      ...ihdr(),
      ...idat,
      ...chunk("IEND", []),
    ]);
  });
});

/* ------------------------------------------------------------------ WebP */

describe("WebP header", () => {
  it("reports a lossy file with every field", () => {
    expect(header(riff(vp8(640, 480)), "image/webp")).toEqual({
      type: "image/webp",
      width: 640,
      height: 480,
      orientation: 1,
      hasAlpha: false,
      metadata: [],
    });
  });

  it("wants RIFF and WEBP", () => {
    const good = riff(vp8(1, 1));
    const wave = Uint8Array.from(good);
    wave.set(A("WAVE"), 8);
    const rifx = Uint8Array.from(good);
    rifx.set(A("RIFX"), 0);
    expect(header(good, "image/webp")).not.toBeNull();
    expect(header(wave, "image/webp")).toBeNull();
    expect(header(rifx, "image/webp")).toBeNull();
  });

  it("reads the extended header from a chunk that ends the file exactly, with 24-bit sizes", () => {
    const b = riff(vp8x(0x050403 + 1, 0x070605 + 1, 0x10));
    expect(b).toHaveLength(30);
    expect(header(b, "image/webp")).toMatchObject({
      width: 0x050404,
      height: 0x070606,
      hasAlpha: true,
    });
  });

  it("takes alpha only from the alpha flag of the extended header", () => {
    for (const flags of [0x00, 0x01, 0x0f, 0x20, 0xef]) {
      expect(
        header(riff(vp8x(2, 2, flags), vp8(2, 2)), "image/webp")?.hasAlpha,
        String(flags),
      ).toBe(false);
    }
    for (const flags of [0x10, 0x11, 0xff]) {
      expect(
        header(riff(vp8x(2, 2, flags), vp8(2, 2)), "image/webp")?.hasAlpha,
        String(flags),
      ).toBe(true);
    }
  });

  it("reads a lossy frame that ends the file exactly, and needs its start code", () => {
    const b = riff(vp8(640, 480));
    expect(b).toHaveLength(30);
    expect(header(b, "image/webp")?.width).toBe(640);
    const noCode = riff(
      wchunk("VP8 ", [0, 0, 0, 0x9d, 0x01, 0x2b, 1, 0, 1, 0]),
    );
    expect(header(noCode, "image/webp")).toBeNull();
    const short = riff(wchunk("VP8 ", [0, 0, 0, 0x9d, 0x01, 0x2a, 1, 0]));
    expect(header(short, "image/webp")).toBeNull();
    const masked = riff(
      wchunk("VP8 ", [0, 0, 0, 0x9d, 0x01, 0x2a, 0xff, 0xff, 0xff, 0xff]),
    );
    expect(header(masked, "image/webp")).toMatchObject({
      width: 0x3fff,
      height: 0x3fff,
    });
  });

  it("reads a lossless frame, its flag bit and its four size bytes", () => {
    const bits = 0x1a2b3c4d;
    expect(header(riff(vp8l(bits)), "image/webp")).toMatchObject({
      width: 15438,
      height: 10413,
      hasAlpha: true,
    });
    expect(header(riff(vp8l(bits & ~(1 << 28))), "image/webp")).toMatchObject({
      width: 15438,
      height: 10413,
      hasAlpha: false,
    });
    expect(header(riff(vp8l(0x00000001)), "image/webp")).toMatchObject({
      width: 2,
      height: 1,
      hasAlpha: false,
    });
    expect(header(riff(vp8l(0x1fffffff)), "image/webp")).toMatchObject({
      width: 16384,
      height: 16384,
      hasAlpha: true,
    });
    expect(header(riff(vp8l(0x0fffffff)), "image/webp")).toMatchObject({
      hasAlpha: false,
    });
  });

  it("reads a lossless frame that ends the file exactly, and needs its signature byte", () => {
    const b = riff(wchunk("VP8L", [0x2f, ...le32(5)]));
    expect(header(b, "image/webp")?.width).toBe(6);
    expect(header(riff(vp8l(5, 0x2e)), "image/webp")).toBeNull();
  });

  it("keeps the size of the extended header when a frame follows", () => {
    expect(
      header(riff(vp8x(100, 50), vp8(640, 480)), "image/webp"),
    ).toMatchObject({ width: 100, height: 50 });
    expect(header(riff(vp8x(100, 50), vp8l(0)), "image/webp")).toMatchObject({
      width: 100,
      height: 50,
      hasAlpha: false,
    });
  });

  it("does not take a size from a chunk that is not a frame", () => {
    // an ALPH chunk whose bytes look like a lossy and a lossless frame header
    const decoy = [0x2f, 0, 0, 0x9d, 0x01, 0x2a, 5, 0, 5, 0];
    expect(
      header(riff(wchunk("ALPH", decoy), vp8(640, 480)), "image/webp"),
    ).toMatchObject({
      width: 640,
      height: 480,
      hasAlpha: true,
    });
    const xmp = header(
      riff(wchunk("XMP ", decoy), vp8(640, 480)),
      "image/webp",
    );
    expect(xmp).toMatchObject({ width: 640, height: 480, metadata: ["xmp"] });
    const exif = header(
      riff(wchunk("EXIF", decoy), vp8(640, 480)),
      "image/webp",
    );
    expect(exif).toMatchObject({ width: 640, height: 480, metadata: ["exif"] });
  });

  it("reads an Exif chunk with and without its prefix, orientation and GPS included", () => {
    const t = tiff([
      [ORIENTATION, 6],
      [GPS, 0],
    ]);
    const withPrefix = riff(
      vp8x(10, 10, 0x08),
      wchunk("EXIF", [...A("Exif\0\0"), ...t]),
      vp8(10, 10),
    );
    const bare = riff(vp8x(10, 10, 0x08), wchunk("EXIF", t), vp8(10, 10));
    for (const b of [withPrefix, bare]) {
      expect(header(b, "image/webp")).toMatchObject({
        orientation: 6,
        metadata: ["exif", "gps"],
      });
    }
  });

  it("reads the last chunk of a file when it is empty and ends the file", () => {
    expect(
      header(riff(vp8(2, 2), wchunk("XMP ", [])), "image/webp")?.metadata,
    ).toEqual(["xmp"]);
    expect(
      header(riff(vp8(2, 2), wchunk("ALPH", [])), "image/webp")?.hasAlpha,
    ).toBe(true);
  });
});

describe("stripping WebP", () => {
  it("writes the new size in all four bytes and clears only the Exif and XMP flags", () => {
    const total = 0x01020304 + 8; // the size field of the stripped file reads 0x01020304
    const exif = wchunk("EXIF", A("Exif\0\0abcd"));
    const frame = total - 12 - 18 - 8;
    const input = new Uint8Array(12 + 18 + exif.length + 8 + frame);
    input.set(bytes(A("RIFF"), le32(input.length - 8), A("WEBP")), 0);
    input.set(vp8x(10, 10, 0xff), 12);
    input.set(exif, 30);
    input.set([...A("VP8 "), ...le32(frame)], 30 + exif.length);
    const r = stripMetadata(input, "image/webp");
    expect(r.removed).toEqual(["exif"]);
    expect(r.bytes).toHaveLength(total);
    expect(Array.from(r.bytes.subarray(4, 8))).toEqual([
      0x04, 0x03, 0x02, 0x01,
    ]);
    expect(r.bytes[20]).toBe(0xf3);
  });

  it("leaves the byte at 20 alone when there is no extended header", () => {
    const b = riff(wchunk("EXIF", A("Exif\0\0ab")), vp8(10, 10, 0xff));
    const r = stripMetadata(b, "image/webp");
    expect(r.removed).toEqual(["exif"]);
    expect(r.bytes[20]).toBe(0xff);
    expect(Array.from(r.bytes.subarray(4, 8))).toEqual(
      le32(r.bytes.length - 8),
    );
  });

  it("returns exactly the bytes that are left, no more", () => {
    const b = riff(
      vp8x(4, 4, 0x08),
      wchunk("EXIF", A("Exif\0\0ab")),
      vp8(4, 4),
    );
    const r = stripMetadata(b, "image/webp");
    expect(r.bytes).toHaveLength(
      b.length - wchunk("EXIF", A("Exif\0\0ab")).length,
    );
  });

  it("only strips types it can parse", () => {
    const b = riff(
      vp8x(4, 4, 0x08),
      wchunk("EXIF", A("Exif\0\0ab")),
      vp8(4, 4),
    );
    expect(stripMetadata(b, "image/avif")).toEqual({ bytes: b, removed: [] });
  });

  it("gives a plain AVIF header", () => {
    expect(readHeader(new Uint8Array(0), "image/avif")).toEqual({
      type: "image/avif",
      width: null,
      height: null,
      orientation: 1,
      hasAlpha: false,
      metadata: [],
    });
  });
});

describe("PhotoUploadError", () => {
  it("names itself and keeps its options", () => {
    const e = new PhotoUploadError("nope", { retryable: true, code: "server" });
    expect(e).toBeInstanceOf(Error);
    expect(e.name).toBe("PhotoUploadError");
    expect(e.message).toBe("nope");
    expect(e.options).toEqual({ retryable: true, code: "server" });
  });
});

/* ------------------------------------------------------------------ plan */

describe("planProcessing at its edges", () => {
  const head = (over: Partial<PhotoHeader> = {}): PhotoHeader => ({
    type: "image/jpeg",
    width: 800,
    height: 600,
    orientation: 1,
    hasAlpha: false,
    metadata: [],
    ...over,
  });

  it.each([
    [1, 800, 600],
    [2, 800, 600],
    [3, 800, 600],
    [4, 800, 600],
    [5, 600, 800],
    [6, 600, 800],
    [7, 600, 800],
    [8, 600, 800],
    [9, 800, 600],
  ])("orientation %i gives %i x %i", (orientation, width, height) => {
    expect(orientedSize({ width: 800, height: 600, orientation })).toEqual({
      width,
      height,
    });
  });

  it("does not resize or recode when processing is off, however big the picture", () => {
    expect(planProcessing(head({ width: 6000, height: 4000 }), false)).toEqual({
      kind: "strip-only",
    });
    expect(
      planProcessing(head({ width: 6000, height: 4000 }), undefined),
    ).toMatchObject({ kind: "reencode", width: 2048 });
  });

  it("plans an oriented re-encode with the defaults, or the quality asked for", () => {
    const turned = head({ orientation: 6 });
    expect(planProcessing(turned, false)).toEqual({
      kind: "reencode",
      width: 600,
      height: 800,
      orientation: 6,
      quarter: 0,
      crop: null,
      type: "image/jpeg",
      quality: 0.82,
    });
    expect(planProcessing(turned, { quality: 0.6 })).toMatchObject({
      quality: 0.6,
      type: "image/jpeg",
    });
    expect(planProcessing(turned, {})).toMatchObject({
      quality: 0.82,
      type: "image/jpeg",
    });
  });

  it("treats `auto` and no type as no conversion", () => {
    expect(planProcessing(head(), { type: "auto" })).toEqual({
      kind: "strip-only",
    });
    expect(planProcessing(head(), {})).toEqual({ kind: "strip-only" });
    expect(planProcessing(head(), { type: "image/webp" })).toMatchObject({
      kind: "reencode",
      type: "image/webp",
    });
  });

  it("swaps the crop frame for a turn of 90 or 270, and for no other", () => {
    const rect = { x: 0, y: 0, width: 0.5, height: 0.25 };
    const size = (quarter: 0 | 90 | 180 | 270) => {
      const p = planProcessing(head(), false, { rect, quarter });
      return p.kind === "reencode" ? [p.width, p.height] : null;
    };
    expect(size(0)).toEqual([400, 150]);
    expect(size(90)).toEqual([300, 200]);
    expect(size(180)).toEqual([400, 150]);
    expect(size(270)).toEqual([300, 200]);
  });

  it("never plans a side below one pixel", () => {
    const tiny = { x: 0, y: 0, width: 0.0001, height: 0.0001 };
    expect(
      planProcessing(head(), false, { rect: tiny, quarter: 0 }),
    ).toMatchObject({ width: 1, height: 1 });
    expect(
      planProcessing(head({ width: 8192, height: 1 }), undefined),
    ).toMatchObject({ width: 2048, height: 1 });
  });

  it("plans an AVIF with an unknown size", () => {
    expect(
      planProcessing(
        head({ type: "image/avif", width: null, height: null }),
        false,
      ),
    ).toEqual({
      kind: "reencode",
      width: 0,
      height: 0,
      orientation: 1,
      quarter: 0,
      crop: null,
      type: "image/webp",
      quality: 0.82,
    });
  });
});

/* ---------------------------------------------------------------- intake */

describe("planIntake at its edges", () => {
  const opts = {
    accept: DEFAULT_ACCEPT,
    maxFiles: 2,
    maxFileBytes: 100,
    maxPixels: 640 * 480,
  };
  const file = (
    b: Uint8Array,
    name: string,
    over: Partial<{ size: number; lastModified: number }> = {},
  ) => ({
    name,
    size: 100,
    lastModified: 1,
    head: b,
    ...over,
  });
  const jpg = (w = 640, h = 480) => jpegOf(sof(w, h));
  const item = (over: Partial<PhotoItem> = {}): PhotoItem => ({
    id: "a",
    name: "a.jpg",
    status: "ready",
    progress: 0,
    attempt: 0,
    source: { bytes: 1, type: "image/jpeg", width: 1, height: 1 },
    output: null,
    previewUrl: null,
    alt: "",
    crop: { rect: null, quarter: 0 },
    error: null,
    result: null,
    fingerprint: "a.jpg:100:1",
    ...over,
  });

  it("accepts the size and the pixel count that are exactly the limit, and not one more", () => {
    const r = planIntake(
      [
        file(jpg(), "a.jpg"),
        file(jpg(641, 480), "b.jpg"),
        file(jpg(), "c.jpg", { size: 101 }),
      ],
      [],
      opts,
    );
    expect(r.accepted.map((a) => a.index)).toEqual([0]);
    expect(r.rejected.map((x) => [x.index, x.error.code])).toEqual([
      [1, "too-many-pixels"],
      [2, "file-too-large"],
    ]);
  });

  it("says a rejection is not retryable and carries no detail", () => {
    const r = planIntake([file(new Uint8Array(4), "x.bin")], [], opts);
    expect(r.rejected).toEqual([
      {
        index: 0,
        name: "x.bin",
        error: {
          code: "type-not-allowed",
          retryable: false,
          detail: undefined,
        },
      },
    ]);
  });

  it("counts each accepted file against the limit within one batch", () => {
    const r = planIntake(
      [
        file(jpg(), "a.jpg"),
        file(jpg(), "b.jpg", { lastModified: 2 }),
        file(jpg(), "c.jpg", { lastModified: 3 }),
      ],
      [],
      opts,
    );
    expect(r.accepted.map((a) => a.index)).toEqual([0, 1]);
    expect(r.rejected.map((x) => [x.index, x.error.code])).toEqual([
      [2, "too-many"],
    ]);
  });

  it("counts the live items already there, not the canceled or failed ones", () => {
    const live = [
      item({ id: "1", fingerprint: "x" }),
      item({ id: "2", fingerprint: "y" }),
    ];
    expect(
      planIntake([file(jpg(), "a.jpg")], live, opts).rejected[0]?.error.code,
    ).toBe("too-many");
    const gone = [
      item({ id: "1", status: "canceled", fingerprint: "x" }),
      item({ id: "2", status: "error", fingerprint: "y" }),
    ];
    expect(
      planIntake(
        [file(jpg(), "a.jpg"), file(jpg(), "b.jpg", { lastModified: 2 })],
        gone,
        opts,
      ).accepted,
    ).toHaveLength(2);
  });

  it("lets a canceled photo come back, but not a failed or finished one", () => {
    for (const [status, ok] of [
      ["canceled", true],
      ["error", false],
      ["done", false],
      ["ready", false],
    ] as const) {
      const r = planIntake([file(jpg(), "a.jpg")], [item({ status })], {
        ...opts,
        maxFiles: 9,
      });
      expect(r.accepted.length, status).toBe(ok ? 1 : 0);
      if (!ok) expect(r.rejected[0]?.error.code).toBe("duplicate");
    }
  });

  it("does not pixel-check a file whose size is unknown", () => {
    const avif = bytes([0, 0, 0, 0x20], A("ftyp"), A("avif"));
    const r = planIntake([file(avif, "a.avif")], [], {
      ...opts,
      accept: ["image/avif"],
      maxPixels: -1,
    });
    expect(r.accepted).toHaveLength(1);
  });
});

/* ------------------------------------------------------------------ crop */

describe("crop maths at its edges", () => {
  it("shows the whole picture for an aspect or a picture that makes no sense", () => {
    const whole = { x: 0, y: 0, width: 1, height: 1 };
    for (const [aspect, image] of [
      [0, 1.5],
      [null, 1.5],
      [NaN, 1.5],
      [Infinity, 1.5],
      [1, 0],
      [1, -2],
      [1, NaN],
      [1, Infinity],
    ] as const) {
      expect(initialCrop(aspect, image), `${aspect} ${image}`).toEqual(whole);
    }
  });

  it("centres the largest frame of the aspect", () => {
    expect(initialCrop(1, 2)).toEqual({ x: 0.25, y: 0, width: 0.5, height: 1 });
    expect(initialCrop(2, 1)).toEqual({ x: 0, y: 0.25, width: 1, height: 0.5 });
    expect(initialCrop(4 / 3, 4 / 3)).toEqual({
      x: 0,
      y: 0,
      width: 1,
      height: 1,
    });
  });

  it("zooms a wide frame down to a floor set by its smaller side", () => {
    const r = zoomRect({ x: 0.25, y: 0.375, width: 0.5, height: 0.25 }, 10);
    expect(r.width).toBeCloseTo(0.1, 10);
    expect(r.height).toBeCloseTo(0.05, 10);
    expect(r.x + r.width / 2).toBeCloseTo(0.5, 10);
    expect(r.y + r.height / 2).toBeCloseTo(0.5, 10);
  });

  it("caps the zoom factor at ten and at a tenth", () => {
    const big = zoomRect({ x: 0.1, y: 0.1, width: 0.8, height: 0.8 }, 20);
    expect(big.width).toBeCloseTo(0.08, 10);
    const out = zoomRect({ x: 0.45, y: 0.45, width: 0.1, height: 0.1 }, 0.01);
    expect(out.width).toBeCloseTo(1, 10);
    const mid = zoomRect({ x: 0.4, y: 0.4, width: 0.2, height: 0.2 }, 0.5);
    expect(mid.width).toBeCloseTo(0.4, 10);
  });

  it("zooms out only as far as the larger side allows", () => {
    const r = zoomRect({ x: 0.25, y: 0, width: 0.5, height: 1 }, 0.1);
    expect(r).toEqual({ x: 0.25, y: 0, width: 0.5, height: 1 });
  });

  it("swaps the aspect for a quarter turn of 90 or 270 only", () => {
    expect(aspectAfter(2, 0)).toBe(2);
    expect(aspectAfter(2, 90)).toBe(0.5);
    expect(aspectAfter(2, 180)).toBe(2);
    expect(aspectAfter(2, 270)).toBe(0.5);
  });
});

/* --------------------------------------------------------------- reducer */

describe("reduce transitions", () => {
  const base = (over: Partial<PhotoItem> = {}): PhotoItem => ({
    id: "a",
    name: "a.jpg",
    status: "queued",
    progress: 0,
    attempt: 0,
    source: { bytes: 1, type: "image/jpeg", width: 8, height: 6 },
    output: null,
    previewUrl: null,
    alt: "",
    crop: { rect: null, quarter: 0 },
    error: null,
    result: null,
    fingerprint: "a",
    ...over,
  });
  const output = {
    blob: new Blob(["x"]),
    type: "image/jpeg" as const,
    width: 8,
    height: 6,
    bytes: 1,
    metadataRemoved: [],
    alt: "",
  };
  const ALL: PhotoStatus[] = [
    "queued",
    "reading",
    "processing",
    "ready",
    "uploading",
    "done",
    "error",
    "canceled",
  ];
  /** The statuses an action changes, found by trying each. */
  const changes = (
    make: (s: PhotoStatus) => PhotoItem,
    action: Parameters<typeof reduce>[1],
  ) =>
    ALL.filter(
      (s) =>
        reduce([make(s)], action)[0] !== make(s) &&
        JSON.stringify(reduce([make(s)], action)[0]) !==
          JSON.stringify(make(s)),
    );

  it("starts reading only from queued, and resets progress", () => {
    expect(
      changes((s) => base({ status: s, progress: 0.5 }), {
        type: "reading",
        id: "a",
      }),
    ).toEqual(["queued"]);
    expect(
      reduce([base({ progress: 0.5 })], { type: "reading", id: "a" })[0],
    ).toMatchObject({ status: "reading", progress: 0 });
  });

  it("moves to processing from queued, reading or processing only", () => {
    expect(
      changes((s) => base({ status: s, progress: 0.2 }), {
        type: "processing",
        id: "a",
        progress: 0.7,
      }),
    ).toEqual(["queued", "reading", "processing"]);
    expect(
      reduce([base({ status: "reading", progress: 0.2 })], {
        type: "processing",
        id: "a",
        progress: 0.7,
      })[0],
    ).toMatchObject({
      status: "processing",
      progress: 0.7,
    });
  });

  it("becomes ready from processing, reading or queued only, and resets progress and error", () => {
    const make = (s: PhotoStatus) =>
      base({
        status: s,
        progress: 0.7,
        error: { code: "upload-failed", retryable: true },
      });
    const action = {
      type: "processed" as const,
      id: "a",
      output,
      previewUrl: "blob:1",
    };
    expect(changes(make, action)).toEqual(["queued", "reading", "processing"]);
    expect(reduce([make("processing")], action)[0]).toMatchObject({
      status: "ready",
      progress: 0,
      error: null,
      previewUrl: "blob:1",
    });
  });

  it("starts uploading from ready only, with progress and error cleared", () => {
    const make = (s: PhotoStatus) =>
      base({
        status: s,
        progress: 0.4,
        error: { code: "upload-failed", retryable: true },
      });
    expect(changes(make, { type: "upload", id: "a" })).toEqual(["ready"]);
    expect(
      reduce([make("ready")], { type: "upload", id: "a" })[0],
    ).toMatchObject({ status: "uploading", progress: 0, error: null });
  });

  it("takes progress while uploading or processing only, and keeps it within 0..1", () => {
    expect(
      changes((s) => base({ status: s }), {
        type: "progress",
        id: "a",
        value: 0.5,
      }),
    ).toEqual(["processing", "uploading"]);
    const one = base({ status: "uploading" });
    expect(
      reduce([one], { type: "progress", id: "a", value: 2 })[0]?.progress,
    ).toBe(1);
    expect(
      reduce([one], { type: "progress", id: "a", value: -1 })[0]?.progress,
    ).toBe(0);
  });

  it("finishes an upload only from uploading", () => {
    expect(
      changes((s) => base({ status: s }), {
        type: "resolved",
        id: "a",
        result: 1,
      }),
    ).toEqual(["uploading"]);
  });

  it("fails from uploading, processing or reading only, and resets progress", () => {
    const action = {
      type: "failed" as const,
      id: "a",
      error: { code: "upload-failed" as const, retryable: true },
    };
    expect(changes((s) => base({ status: s, progress: 0.5 }), action)).toEqual([
      "reading",
      "processing",
      "uploading",
    ]);
    expect(
      reduce([base({ status: "uploading", progress: 0.5 })], action)[0],
    ).toMatchObject({
      status: "error",
      progress: 0,
      error: { code: "upload-failed", retryable: true },
    });
  });

  it("retries an error that has a reason, and nothing else", () => {
    const e = { code: "upload-failed" as const, retryable: true };
    expect(
      reduce([base({ status: "error", error: null })], {
        type: "retry",
        id: "a",
      })[0],
    ).toMatchObject({ status: "error" });
    expect(
      reduce([base({ status: "ready", error: e })], {
        type: "retry",
        id: "a",
      })[0],
    ).toMatchObject({ status: "ready", error: e });
    const r = reduce(
      [base({ status: "error", error: e, progress: 0.5, attempt: 2 })],
      { type: "retry", id: "a" },
    )[0];
    expect(r).toMatchObject({
      status: "queued",
      progress: 0,
      attempt: 3,
      error: null,
    });
  });

  it("cancels anything that is not finished, with a reason that cannot be retried", () => {
    const canceled = reduce([base({ status: "uploading", progress: 0.6 })], {
      type: "cancel",
      id: "a",
    })[0];
    expect(canceled).toMatchObject({
      status: "canceled",
      progress: 0,
      error: { code: "canceled", retryable: false },
    });
    expect(
      changes((s) => base({ status: s }), { type: "cancel", id: "a" }),
    ).toEqual([
      "queued",
      "reading",
      "processing",
      "ready",
      "uploading",
      "error",
    ]);
  });
});

/* ----------------------------------------------------------------- words */

describe("words at their edges", () => {
  it("switches unit exactly at a kilobyte and a megabyte", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1023)).toBe("1023 B");
    expect(formatBytes(1024)).toBe("1 KB");
    expect(formatBytes(1048575)).toBe("1024 KB");
    expect(formatBytes(1048576)).toBe("1.0 MB");
    expect(formatBytes(1572864)).toBe("1.5 MB");
  });

  it("says each error in words", () => {
    expect(DEFAULT_ERROR_TEXT).toEqual({
      "type-not-allowed": "not a photo we can take",
      "too-many": "too many photos",
      "file-too-large": "the file is too large",
      "too-many-pixels": "the picture is too large",
      duplicate: "already added",
      "decode-failed": "the photo could not be read",
      "unsupported-format": "this browser cannot open that format",
      "encode-failed": "the photo could not be prepared",
      "upload-failed": "the connection dropped",
      canceled: "canceled",
    });
  });

  const item = (over: Partial<PhotoItem> = {}): PhotoItem => ({
    id: "a",
    name: "a.jpg",
    status: "uploading",
    progress: 0,
    attempt: 0,
    source: { bytes: 1, type: "image/jpeg", width: 8, height: 6 },
    output: null,
    previewUrl: null,
    alt: "",
    crop: { rect: null, quarter: 0 },
    error: null,
    result: null,
    fingerprint: "a",
    ...over,
  });
  const ctx = { online: true, wasOnline: true };

  it("says nothing for an item that is new, or whose status did not change", () => {
    expect(announcements([item()], [item({ progress: 0.5 })], ctx)).toEqual([]);
    expect(
      announcements(
        [item({ status: "done" })],
        [item({ status: "done" })],
        ctx,
      ),
    ).toEqual([]);
    expect(announcements([], [item({ status: "done" })], ctx)).toEqual([
      "1 photo added",
    ]);
  });

  it("says nothing for an error that has no reason", () => {
    expect(
      announcements([item()], [item({ status: "error", error: null })], ctx),
    ).toEqual([]);
  });

  it("numbers photos by place in the list and uses the words it is given", () => {
    const prev = [item({ id: "x", status: "done" }), item({ id: "y" })];
    const next = [
      item({ id: "x", status: "done" }),
      item({
        id: "y",
        status: "error",
        error: { code: "canceled", retryable: false },
      }),
    ];
    expect(
      announcements(prev, next, { ...ctx, text: { canceled: "stopped" } }),
    ).toEqual(["Photo 2 failed: stopped. Try again is available"]);
    expect(announcements(prev, next, ctx)).toEqual([
      "Photo 2 failed: canceled. Try again is available",
    ]);
  });
});
