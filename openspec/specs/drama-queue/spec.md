# drama-queue Specification

## Purpose

The drama queue is the content layer of the cdramas site: the list
of YouTube-sourced dramas the owner is working through, the state
machine that tracks each drama's and episode's watch status, and the
home + continue-watching surfaces that let the owner pick what to
watch next.

## Requirements

### Requirement: Drama entry shape

The system SHALL represent each drama as a record with a stable slug
derived from its source, a display title (Chinese + English when
available), a description, a poster image URL, a channel reference,
a source kind (`video` or `playlist`), a drama-level `state`
(`unwatched` / `watching` / `watched`), an ordered list of episodes,
and an optional subtitle-offset in seconds.

#### Scenario: Minimal valid single-video drama

- **WHEN** a drama record declares `source: "video"` with one
  episode, a slug, a title, a poster URL, and a state
- **THEN** the system renders it in the home and continue-watching
  surfaces as appropriate for its state

#### Scenario: Minimal valid playlist-sourced drama

- **WHEN** a drama record declares `source: "playlist"` with two or
  more episodes
- **THEN** each episode is reachable at `/watch/:slug/:episode` and
  the drama's state derives from the aggregate of its episodes

### Requirement: Episode entry shape

The system SHALL represent each episode as a record with a stable
integer index starting at 1, a YouTube `videoId`, a title, a
duration in seconds, an episode-level `state`
(`unwatched` / `watching` / `watched`), and an optional
`resumeSeconds` indicating the last known playback timestamp.

#### Scenario: Dangling resume position

- **WHEN** an episode record carries a `resumeSeconds` value that
  exceeds the episode's duration
- **THEN** the system treats the episode as if `resumeSeconds` were
  zero when resuming playback and surfaces no error

### Requirement: Fixed watch-state vocabulary

The system SHALL restrict watch state — at both drama and episode
level — to exactly three values: `unwatched`, `watching`, and
`watched`. The system SHALL reject any record whose declared state
is outside that set.

#### Scenario: Valid state

- **WHEN** a drama or episode record declares state `unwatched`,
  `watching`, or `watched`
- **THEN** the system treats it as a valid record

#### Scenario: Unknown state

- **WHEN** a drama or episode record declares a state outside the
  three fixed values
- **THEN** the system surfaces a load-time error identifying the
  offending record and refuses to render the queue until the record
  is corrected

### Requirement: Watch-state state machine

The system SHALL enforce deterministic transitions between the
three episode states and SHALL derive drama-level state from the
aggregate of its episodes, per the scenarios below.

#### Scenario: First play

- **WHEN** an episode in `unwatched` begins playback
- **THEN** it transitions to `watching` and its parent drama
  transitions to `watching` if it was previously `unwatched`

#### Scenario: Mark watched

- **WHEN** the owner clicks mark-watched on an episode in `watching`
- **THEN** the episode transitions to `watched`; if every episode in
  the drama is now `watched`, the drama transitions to `watched`

#### Scenario: Un-mark watched during playback

- **WHEN** the owner un-marks a `watched` episode while a player
  session is active on that episode
- **THEN** the episode transitions to `watching` and its parent
  drama transitions to `watching` if it was `watched`

#### Scenario: Watched drama is a terminal UI state

- **WHEN** a drama's state becomes `watched`
- **THEN** the drama disappears from both the home and continue-
  watching views in the current session

### Requirement: Removal-on-watched by the pipeline

The system SHALL treat `watched` as a soft-tombstone that the daily
sync pipeline (see `drama-sheet-sync`) removes from the committed
`data/dramas.json` on its next run. Between the mark-watched action
and the next pipeline run, the UI SHALL filter the drama out
locally.

#### Scenario: Immediate UI filtering

- **WHEN** the owner marks the last unwatched episode of a drama as
  watched
- **THEN** the drama vanishes from the home grid without waiting for
  the pipeline

#### Scenario: Pipeline cleanup

- **WHEN** the daily pipeline runs after a drama was marked watched
- **THEN** that drama's record is absent from the resulting
  `data/dramas.json` committed to the repo

### Requirement: Home surface

The system SHALL render a home route at `/` that lists every drama
whose state is `unwatched` or `watching`, as a grid of tiles
showing the poster, title, short description, and current state.
Watched dramas MUST NOT appear here.

#### Scenario: Default load

- **WHEN** a visitor loads the site root
- **THEN** every `unwatched` and `watching` drama is visible, with
  its state visibly distinguishable (e.g., a "watching" badge)

#### Scenario: Click through

- **WHEN** a visitor clicks a drama tile on home
- **THEN** the system navigates to that drama's watch screen,
  landing on the first `unwatched` or `watching` episode (ascending
  by index)

### Requirement: Continue-watching surface

The system SHALL render a route at `/continue` that lists dramas in
the `watching` state, ordered by most recent interaction, and each
item SHALL resume from the last `watching` episode's
`resumeSeconds` when clicked.

#### Scenario: Watching dramas visible

- **WHEN** a visitor opens `/continue` and at least one drama is in
  `watching` state
- **THEN** that drama appears in the list with its most recent
  episode and resume timestamp surfaced

#### Scenario: Empty state

- **WHEN** a visitor opens `/continue` and no drama is in `watching`
  state
- **THEN** the route renders an unobtrusive "nothing in progress"
  message without broken layout

### Requirement: Static committed source

The system SHALL load the drama queue from `data/dramas.json`
committed to the repo and SHALL treat that file as the sole
build-time source of truth for the catalog. Runtime UI mutations
flow to the sheet through `drama-sheet-sync`; they MUST NOT be
expected to persist into `data/dramas.json` within the same browser
session.

#### Scenario: Deploy pipeline

- **WHEN** `data/dramas.json` changes and the site is redeployed
- **THEN** the updated catalog is reflected on the next visit
