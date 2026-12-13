# drama-watch Specification

## Purpose

The watch screen is the full-page video surface: an embedded
YouTube player for a specific episode, a hover-revealed overlay of
prev / next / mark-watched controls, an interactive subtitle layer
rendered on top of the player, a ±seconds subtitle-offset control,
and per-episode resume position tracking.

## Requirements

### Requirement: Route shape

The system SHALL expose the watch screen at
`/watch/:slug/:episode` where `:slug` identifies a drama and
`:episode` is the 1-based episode index. The route SHALL render the
embedded YouTube player for the matching episode's `videoId` and
resume playback from the episode's `resumeSeconds` when present.

#### Scenario: Known slug and episode

- **WHEN** a visitor navigates to a known drama slug and a valid
  episode index
- **THEN** the YouTube player loads the correct `videoId` and
  playback starts at `resumeSeconds` (or zero when unset)

#### Scenario: Unknown slug or episode

- **WHEN** a visitor navigates to a slug or episode index not
  present in the current catalog
- **THEN** the route redirects to `/` rather than rendering a blank
  player

### Requirement: Hover-revealed overlay

The system SHALL render a controls overlay above the player that
becomes visible on pointer movement over the player area and fades
out after a short idle interval. The overlay SHALL contain at
minimum: a previous-episode button, a next-episode button, and a
mark-watched toggle for the current episode.

#### Scenario: Overlay appears

- **WHEN** the pointer moves inside the player area while the
  overlay is hidden
- **THEN** the overlay becomes visible

#### Scenario: Overlay fades

- **WHEN** the pointer is idle inside the player area for the
  overlay's dismissal interval
- **THEN** the overlay fades back out and the player retains focus

#### Scenario: No previous on first episode

- **WHEN** the current episode is index 1
- **THEN** the previous-episode button is absent or disabled

### Requirement: Next-episode advance

The system SHALL implement the next button as a compound action:
mark the current episode as `watched`, then either advance to the
next episode (if one exists) or, if the current episode is the
last, mark the drama as `watched` and navigate to `/`.

#### Scenario: Not last episode

- **WHEN** the owner clicks next on an episode that has a successor
- **THEN** the current episode transitions to `watched` and the
  route navigates to the next episode's watch screen

#### Scenario: Last episode

- **WHEN** the owner clicks next on the final episode
- **THEN** that episode and the drama both transition to `watched`
  and the route navigates to `/`

### Requirement: Playback-driven state transitions

The system SHALL subscribe to the embedded player's state events
and SHALL apply the state-machine transitions defined by
`drama-queue`:

- `unwatched` → `watching` the first time playback is initiated
  for the episode
- `watched` → `watching` if the owner un-marks a watched episode
  while a player session is active

Playback events MUST NOT by themselves transition an episode to
`watched`; that transition is reserved for the explicit controls
(mark-watched toggle, next button).

#### Scenario: First play

- **WHEN** the player begins playback on an episode currently in
  `unwatched` state
- **THEN** the episode transitions to `watching` and a write to the
  sheet is scheduled

#### Scenario: Un-mark during playback

- **WHEN** the owner toggles the mark-watched control off while the
  player is playing a `watched` episode
- **THEN** the episode transitions to `watching`

### Requirement: Resume position tracking

The system SHALL read playback time from the player during active
sessions and SHALL persist `resumeSeconds` to the sheet at most
once per a throttled interval (minimum 10 seconds), plus once on
pause and once on visibility-hidden. Resume SHALL round to whole
seconds.

#### Scenario: Normal playback

- **WHEN** a player session plays continuously for longer than the
  throttle interval
- **THEN** the sheet receives at most one `resumeSeconds` write per
  interval

#### Scenario: Pause or tab close

- **WHEN** the owner pauses or switches away from the tab
- **THEN** the current `resumeSeconds` is flushed to the sheet
  before the session goes idle

### Requirement: Interactive subtitle overlay

The system SHALL render its own subtitle overlay above the player
(rather than relying on the native YouTube caption track) so each
token in the active caption line is tappable. Tapping a token
SHALL surface a popover populated by `drama-lookup` (pinyin,
simplified, gloss, HSK level annotation).

#### Scenario: Tap a word

- **WHEN** the owner taps a Chinese token in the active caption
- **THEN** a popover appears with that token's lookup result from
  `drama-lookup`

#### Scenario: Lookup miss

- **WHEN** the tapped token has no lookup match
- **THEN** the popover still appears and surfaces the raw token
  with a clear "no definition found" state rather than failing
  silently

### Requirement: Subtitle source and segmentation

The system SHALL source caption content from the YouTube video's
caption tracks, tokenize each caption line into clickable units
suitable for Chinese (Chinese tokens grouped by the segmentation
the data layer provides), and preserve non-token glyphs
(punctuation, spaces, Latin letters) unmodified in the rendered
line.

#### Scenario: Chinese caption line

- **WHEN** an active caption line contains Chinese text
- **THEN** each Chinese token is wrapped in a tappable element
  while punctuation and non-Chinese characters remain non-tappable
  inline

#### Scenario: No captions available

- **WHEN** a video has no caption tracks resolvable from YouTube
- **THEN** the overlay renders nothing and the player plays
  normally without error

### Requirement: Subtitle offset control

The system SHALL expose a ±seconds offset control that shifts the
caption display timing earlier or later relative to the player's
current time. The current offset SHALL be per-drama, persisted to
the sheet, and applied to every episode of that drama.

#### Scenario: Shift captions later

- **WHEN** the owner increments the offset by +1 second
- **THEN** each caption line is displayed one second later than its
  original timing and the new offset is written to the sheet

#### Scenario: Offset persists across episodes

- **WHEN** the owner sets an offset on episode 1 and navigates to
  episode 2 of the same drama
- **THEN** episode 2's captions use the same offset without
  re-asking

### Requirement: Design-token adoption

The watch surface SHALL style every element (overlay, buttons,
popover, caption text container) using tokens from the Lung Family
`design-tokens` capability's dark variant, with no ad-hoc color,
font-family, or radius values.

#### Scenario: Caption popover

- **WHEN** the popover renders
- **THEN** its surface, border, text, radii, and motion all resolve
  through the shared tokens
