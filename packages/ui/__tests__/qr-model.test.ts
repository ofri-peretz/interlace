/**
 * qr-model: pins the encoder to the standard. The capacity table is checked at its
 * published anchors (ISO/IEC 18004: 17/14/11/7 bytes at version 1, 2953/2331/1663/1273
 * at version 40) and, for every version and level, against a recorded table. Each code is
 * compared by a fingerprint of its modules, so a changed error-correction table, block
 * split, mask, penalty rule or format/version bit changes a fingerprint.
 */
import { describe, expect, it } from "vitest";
import {
  encodeQr,
  qrCapacity,
  qrPath,
  type QrErrorCorrection,
} from "../src/games/qr-model.js";

const LEVELS: QrErrorCorrection[] = ["L", "M", "Q", "H"];

function fingerprint(modules: boolean[][]): string {
  let h = 2166136261;
  for (const row of modules) {
    for (const dark of row) {
      h ^= dark ? 1 : 0;
      h = Math.imul(h, 16777619) >>> 0;
    }
  }
  return h.toString(16);
}

/** Deterministic lower-case text of a given byte length. */
function text(n: number, seed: number): string {
  let s = seed;
  let out = "";
  for (let i = 0; i < n; i++) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    out += String.fromCharCode(97 + ((s >>> 16) % 26));
  }
  return out;
}

// prettier-ignore
const CAPACITY: Record<QrErrorCorrection, number[]> = {
  L: [17,32,53,78,106,134,154,192,230,271,321,367,425,458,520,586,644,718,792,858,929,1003,1091,1171,1273,1367,1465,1528,1628,1732,1840,1952,2068,2188,2303,2431,2563,2699,2809,2953],
  M: [14,26,42,62,84,106,122,152,180,213,251,287,331,362,412,450,504,560,624,666,711,779,857,911,997,1059,1125,1190,1264,1370,1452,1538,1628,1722,1809,1911,1989,2099,2213,2331],
  Q: [11,20,32,46,60,74,86,108,130,151,177,203,241,258,292,322,364,394,442,482,509,565,611,661,715,751,805,868,908,982,1030,1112,1168,1228,1283,1351,1423,1499,1579,1663],
  H: [7,14,24,34,44,58,64,84,98,119,137,155,177,194,220,250,280,310,338,382,403,439,461,511,535,593,625,658,698,742,790,842,898,958,983,1051,1093,1139,1219,1273],
};

/** Versions 1 to 40, `fingerprint:mask`, for text that fills the version exactly. */
// prettier-ignore
const FULL: Record<QrErrorCorrection, string[]> = {
  L: ['e7901753:1','57609107:2','12ff60d8:2','b6d455b0:2','49f89495:2','c6d12882:2','d7eaa95d:2','bb37eee9:2','47e9cb6b:2','e151cb35:4','8a5e31f3:2','27aef639:2','66ee86b7:2','9b41f285:2','ac496cd9:2','21784b8:2','d48f3fb3:2','d78027d7:2','44986cab:2','1ffac797:2','7bf64ef5:4','85147c65:2','60a34d2d:2','6b7a85e7:2','1667946d:2','69b76b4b:2','fbeacadd:2','abe9512a:2','d6435ac7:2','61b2d3fd:2','b30bc43a:2','aba1b7e:2','d1c71a4e:2','d96a0f15:2','32bf7e89:2','45920195:2','f4ba91fb:2','d194ac45:2','ca0c2a57:2','7efa29cf:2'],
  M: ['76cb967:7','34c495ff:2','567f7888:2','26cf63ac:2','3dd3b64f:2','2d88edd4:2','35f7c609:2','f8b0e2ef:2','dea4f3f5:2','9155691b:4','ca4d88b1:2','c1ae9ebd:2','9e4d20b3:2','be54116f:2','a20a14b7:2','fb0f8ec4:2','5326812d:2','e2a99ef:2','ecc6fc87:2','54160b17:2','46f3b4c1:2','d90b6edb:2','76e17829:4','5a3422cf:2','91d07c99:2','ce015f17:2','81ecc591:2','d47a3d9e:2','832ef8c9:2','19ab7b33:2','78ad55b0:2','94a30828:2','73e37c80:2','aa0e70cd:2','427dfe09:2','f9c28f91:2','c9fcb885:2','cf0f503b:2','bce3b9cb:2','9f809c0d:2'],
  Q: ['85472c91:4','8f34471:2','3eeab1a5:0','c0e51850:2','82444dd9:2','1b441ec8:2','b8af3789:6','8c2ad7b4:5','deaf56ef:2','830721d5:6','b3412593:2','1b67f8e1:4','186d964b:5','5637c2c1:2','4a5d3f8d:2','6e85250:2','dc2e3863:2','c32b1e5f:2','25b7e42b:2','e62fbb6d:2','304e64ab:6','45687bd1:6','eacca631:2','8be62901:2','8f06c163:2','5cbd8965:2','7e809d57:2','ed30f062:2','b4dc2c1d:2','652c6f0f:2','1a3803ca:2','792b166e:2','c8bc3110:2','bd6f63db:2','98167f6d:2','44d0cb6f:2','dee888e7:2','860980c1:2','c906efd1:2','40dca0c1:2'],
  H: ['6c767ff7:0','25e3535f:6','d9cdffaa:2','af40e90a:3','2df2a887:2','468427c8:2','2e0ab61b:3','34300ff1:2','dcc30dd1:2','e2997148:1','f49b6ed6:5','a09c2847:2','ef9da1a5:2','d5d15b49:2','6a5cfb57:2','bc48df16:2','a1fd8bc7:2','9c94c4a7:2','9c564dc1:2','5bfe55e7:2','c4a7ea67:2','d450a7f:2','a6e408dd:2','24035bd9:6','29c3bb15:2','5258cfdb:2','d7872cab:2','81f73c3e:2','78b3e3a3:2','52f20fb6:4','8a75a5f0:2','ce7b22e4:2','a0ac3d58:2','15b6d22f:2','76e87069:4','e30b6119:2','794a2bff:2','28e90533:2','3cc5b479:2','c9465d73:2'],
};

/** A short text at these versions, so the terminator and pad bytes are exercised. */
const SHORT_VERSIONS = [1, 2, 7, 10, 27, 40];
// prettier-ignore
const SHORT: Record<QrErrorCorrection, string[]> = {
  L: ['a2d131ef:3','4fb79c1b:2','ad8aa7b5:4','9adc5855:2','f1e38731:4','f0332339:2'],
  M: ['a2ac100f:2','e69147cb:2','3fbac247:0','480974af:0','4e485d77:0','4654fd5:2'],
  Q: ['ac1aa7cd:6','3a56cb04:5','518c9d93:0','41d79d57:2','34b3c53b:4','3cf69951:0'],
  H: ['ba393bd1:6','4582e917:2','f86ea47:6','dea59199:0','72dae5c1:4','e13655ab:4'],
};

describe("qr-model against the standard", () => {
  it("reports the standard capacities at version 1 and 40", () => {
    expect(LEVELS.map((l) => qrCapacity(1, l))).toEqual([17, 14, 11, 7]);
    expect(LEVELS.map((l) => qrCapacity(40, l))).toEqual([
      2953, 2331, 1663, 1273,
    ]);
  });

  it("defaults the capacity level to M", () => {
    expect(qrCapacity(1)).toBe(14);
    expect(qrCapacity(10)).toBe(qrCapacity(10, "M"));
  });

  it.each(LEVELS)(
    "capacity at level %s matches the table and grows with the version",
    (level) => {
      const caps = Array.from({ length: 40 }, (_, i) =>
        qrCapacity(i + 1, level),
      );
      expect(caps).toEqual(CAPACITY[level]);
      for (let i = 1; i < caps.length; i++)
        expect(caps[i]).toBeGreaterThan(caps[i - 1]!);
    },
  );

  it.each(LEVELS)(
    "encodes text that fills every version at level %s exactly as recorded",
    (level) => {
      const got = Array.from({ length: 40 }, (_, i) => {
        const v = i + 1;
        const m = encodeQr(text(qrCapacity(v, level), v), {
          errorCorrection: level,
        });
        expect(m.version).toBe(v);
        expect(m.size).toBe(v * 4 + 17);
        expect(m.errorCorrection).toBe(level);
        expect(m.modules).toHaveLength(m.size);
        return `${fingerprint(m.modules)}:${m.mask}`;
      });
      expect(got).toEqual(FULL[level]);
    },
    60_000,
  );

  it.each(LEVELS)(
    "pads short text at level %s exactly as recorded",
    (level) => {
      const got = SHORT_VERSIONS.map((v) => {
        const m = encodeQr(`hi ${v}`, {
          errorCorrection: level,
          minVersion: v,
        });
        expect(m.version).toBe(v);
        return `${fingerprint(m.modules)}:${m.mask}`;
      });
      expect(got).toEqual(SHORT[level]);
    },
  );

  it("moves up one version when the text is one byte over the capacity", () => {
    expect(encodeQr(text(14, 1)).version).toBe(1);
    expect(encodeQr(text(15, 1)).version).toBe(2);
    expect(
      encodeQr(text(qrCapacity(9, "H") + 1, 1), { errorCorrection: "H" })
        .version,
    ).toBe(10);
  });

  it("defaults to level M and version 1, with a mask in 0 to 7", () => {
    const m = encodeQr("a");
    expect(m.errorCorrection).toBe("M");
    expect(m.version).toBe(1);
    expect(m.size).toBe(21);
    expect(m.mask).toBeGreaterThanOrEqual(0);
    expect(m.mask).toBeLessThanOrEqual(7);
    expect(m.modules.every((r) => r.length === 21)).toBe(true);
  });

  it("floors and clamps minVersion to 1 to 40", () => {
    expect(encodeQr("a", { minVersion: 0 }).version).toBe(1);
    expect(encodeQr("a", { minVersion: -5 }).version).toBe(1);
    expect(encodeQr("a", { minVersion: 2.9 }).version).toBe(2);
    expect(encodeQr("a", { minVersion: 99 }).version).toBe(40);
  });

  it("is deterministic", () => {
    expect(encodeQr("https://example.com/join/ABCD")).toEqual(
      encodeQr("https://example.com/join/ABCD"),
    );
  });

  it("counts UTF-8 bytes, not characters", () => {
    expect(encodeQr("é".repeat(7)).version).toBe(1);
    expect(encodeQr("é".repeat(8)).version).toBe(2);
  });

  it("throws a RangeError naming the byte count when nothing fits", () => {
    const tooLong = "x".repeat(qrCapacity(40, "M") + 1);
    expect(() => encodeQr(tooLong)).toThrow(RangeError);
    expect(() => encodeQr(tooLong)).toThrow(
      `Text is too long for a QR code (${tooLong.length} bytes).`,
    );
  });

  it("draws the fixed patterns of version 1", () => {
    const { modules: m } = encodeQr("a");
    for (const [ox, oy] of [
      [0, 0],
      [14, 0],
      [0, 14],
    ] as const) {
      for (let dy = 0; dy < 7; dy++) {
        for (let dx = 0; dx < 7; dx++) {
          const d = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
          expect(m[oy + dy]![ox + dx]).toBe(d !== 2);
        }
      }
    }
    for (let i = 0; i < 8; i++) {
      expect(m[7]![i]).toBe(false);
      expect(m[i]![7]).toBe(false);
      expect(m[7]![20 - i]).toBe(false);
      expect(m[20 - i]![7]).toBe(false);
    }
    for (let i = 8; i < 13; i++) {
      expect(m[6]![i]).toBe(i % 2 === 0);
      expect(m[i]![6]).toBe(i % 2 === 0);
    }
    expect(m[13]![8]).toBe(true);
  });

  it("draws the alignment pattern of version 2", () => {
    const { modules: m } = encodeQr("a", { minVersion: 2 });
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        expect(m[18 + dy]![18 + dx]).toBe(
          Math.max(Math.abs(dx), Math.abs(dy)) !== 1,
        );
      }
    }
  });
});

describe("qrPath", () => {
  const modules = [
    [true, true, false],
    [false, false, false],
    [true, false, true],
  ];

  it("draws each horizontal run as one rectangle offset by the default quiet zone of 4", () => {
    expect(qrPath({ size: 3, modules })).toBe(
      "M4 4h2v1h-2zM4 6h1v1h-1zM6 6h1v1h-1z",
    );
  });

  it("takes the margin from the argument, including 0", () => {
    expect(qrPath({ size: 3, modules }, 1)).toBe(
      "M1 1h2v1h-2zM1 3h1v1h-1zM3 3h1v1h-1z",
    );
    expect(qrPath({ size: 3, modules }, 0)).toBe(
      "M0 0h2v1h-2zM0 2h1v1h-1zM2 2h1v1h-1z",
    );
  });

  it("is empty for an all-light matrix", () => {
    expect(
      qrPath({
        size: 2,
        modules: [
          [false, false],
          [false, false],
        ],
      }),
    ).toBe("");
  });

  it("stops each run at the matrix size", () => {
    expect(
      qrPath(
        {
          size: 2,
          modules: [
            [true, true, true],
            [false, false, false],
          ],
        },
        0,
      ),
    ).toBe("M0 0h2v1h-2z");
  });
});
