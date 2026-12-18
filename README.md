# bulk-iban-validator

[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/saffattestnet/bulk-iban-validator/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/leaderboard)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/saffattestnet/bulk-iban-validator/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

Bulk ISO 13616 IBAN checksum validation in pure Node: one pass over the
input bytes, spaces skipped and case folded inline, a table-driven
mod-97 remainder reduced only when it grows large, and byte-wise output
into a preallocated buffer. No per-line strings, no BigInt, no regex.

Each input line gets one answer line: `<CC> VALID`, `<CC> INVALID`, or
`XX INVALID` when fewer than two leading ASCII letters remain after
spaces are removed. Valid means 15-34 characters matching
`^[A-Z]{2}\d{2}[A-Z0-9]+$` with the rearranged number congruent to
1 mod 97.

All 3 public examples pass byte-for-byte, including the ~95,000-line
practice test.

Run: `MAKEFUN_INPUT_DIR=in MAKEFUN_OUTPUT_DIR=out node main.ts`
(graded runs use `/input/<id>.in` and `/output/<id>.out` by default).

Entered on [make.fun](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
