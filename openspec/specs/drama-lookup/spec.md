# drama-lookup Specification

## Purpose

Click-to-define: given a Chinese token, resolve it to a reference
entry suitable for showing inline during subtitle playback.
Independent of catalog and watch so any other surface in the app can
reuse the same lookup contract.

## Requirements

### Requirement: Lookup contract

The system SHALL expose a function-like lookup — `lookup(token:
string) → LookupResult | null` — that returns a structured record
for a Chinese token or `null` if no match exists. A result SHALL
include at minimum: the simplified form, the pinyin reading, an
English gloss array, and a nullable HSK level (1–9 or null).

#### Scenario: Known word

- **WHEN** a caller invokes `lookup` with a simplified-Chinese
  token present in the dictionary
- **THEN** the result contains that token's simplified form, pinyin,
  gloss list, and HSK level (or `null` if not an HSK word)

#### Scenario: Unknown token

- **WHEN** a caller invokes `lookup` with a token not present in
  the dictionary
- **THEN** the lookup returns `null` without throwing

### Requirement: Data sources

The system SHALL load its dictionary from a bundled CEDICT snapshot
(`data/cedict.json`) and its HSK level annotations from a bundled
snapshot (`data/hsk.json`) committed to the repo. The HSK data
SHALL be derived from the HSK 3.0 vocabulary used by
`~/Documents/chinese/` so the two sites agree on level
assignments.

#### Scenario: Deploy pipeline

- **WHEN** either data file changes and the site is redeployed
- **THEN** subsequent lookups reflect the new values

#### Scenario: Missing data file

- **WHEN** either data file is absent at import time
- **THEN** the system surfaces a load-time error identifying the
  missing file rather than silently returning no matches

### Requirement: Case where CEDICT has it but HSK doesn't

The system SHALL return a result for any CEDICT-known token
regardless of whether that token appears in the HSK dataset. When
the token is not in the HSK dataset, the result's HSK level SHALL
be `null`.

#### Scenario: CEDICT-only word

- **WHEN** a caller looks up a word present in CEDICT but not in
  the HSK dataset
- **THEN** the result carries simplified, pinyin, gloss, and `hsk:
  null`

### Requirement: No side effects

The lookup SHALL be a pure data query. It SHALL NOT record which
tokens the owner tapped, SHALL NOT track frequency, SHALL NOT
starbox, SHALL NOT open any form of review queue or SRS. Any such
tracking is explicitly out of scope and MUST remain out of this
capability.

#### Scenario: Repeated lookups

- **WHEN** the owner taps the same token many times
- **THEN** no state accumulates in the client or the sheet as a
  result of those taps

### Requirement: Segmentation helper

The system SHALL provide a tokenization helper that, given a line
of Chinese text, returns an ordered array of segments where each
segment is either a Chinese token (eligible for `lookup`) or a
raw-string pass-through (punctuation, spaces, non-Chinese). The
segmentation SHALL prefer longest-match against the dictionary so
multi-character words stay together.

#### Scenario: Mixed line

- **WHEN** the helper receives a line like `他说："吃饭了吗？"`
- **THEN** the result interleaves Chinese tokens (preferring
  longest matches in CEDICT) with pass-through segments for the
  punctuation and spaces

#### Scenario: Two-character beats one-character

- **WHEN** a two-character sequence is present in the dictionary
  and both of its single characters are also present
- **THEN** the helper emits the two-character token rather than
  splitting into two single-character tokens
