// Greedy longest-match tokenizer against a dictionary keyset.
// Chinese runs collapse into the longest matching dict entry; everything
// else (punctuation, Latin, spaces) passes through as a raw segment.

export type Segment =
  | { kind: "token"; text: string }
  | { kind: "raw"; text: string };

const MAX_TOKEN_LEN = 8; // CC-CEDICT entries longer than this are rare.

const HAN_RE = /[㐀-鿿\u{20000}-\u{2ffff}]/u;

function isHan(ch: string): boolean {
  return HAN_RE.test(ch);
}

export function tokenize(line: string, dict: Set<string>): Segment[] {
  const out: Segment[] = [];
  let i = 0;
  while (i < line.length) {
    const ch = line[i];
    if (isHan(ch)) {
      // Longest-match against dict, backing off one char at a time.
      const upper = Math.min(MAX_TOKEN_LEN, line.length - i);
      let matched: string | null = null;
      for (let len = upper; len >= 2; len--) {
        const candidate = line.slice(i, i + len);
        if (dict.has(candidate)) {
          matched = candidate;
          break;
        }
      }
      if (matched) {
        out.push({ kind: "token", text: matched });
        i += matched.length;
      } else {
        // Single Han char. Treat as a token even if not in dict — the
        // lookup consumer handles misses, and a Han character is always
        // a meaningful tap target.
        out.push({ kind: "token", text: ch });
        i += 1;
      }
    } else {
      // Collapse a run of non-Han into one raw segment.
      let j = i;
      while (j < line.length && !isHan(line[j])) j++;
      out.push({ kind: "raw", text: line.slice(i, j) });
      i = j;
    }
  }
  return out;
}
