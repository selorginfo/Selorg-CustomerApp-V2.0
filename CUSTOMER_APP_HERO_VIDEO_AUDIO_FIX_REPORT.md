# Selorg Customer App – Hero Video Rendering + Background Playback Fix

## Exact regression-causing change

After the “no background audio” requirement, follow-up patches rewrote hero rendering instead of only controlling pause/mute:

1. **Nested horizontal `ScrollView` + surface flush** — even with `playing: true`, ExoPlayer logged `Discard frames from previous generation` / surface recreation, leaving a permanent black TextureView while audio could still start.
2. **Later “black screen fixes”** (loaded/first-frame gates, seek priming, ViewType swaps, remount keys, forced poster overlays) compounded the issue and hid the real failure mode.

Git baseline that still had working TextureView playback props: commit `775e0a0` (`HeroCarousel.tsx`).

## What we restored / changed

### Rendering (preserved from last known-good player config)

- `react-native-video` **TextureView**
- `source={{ uri }}`, `resizeMode="contain"`
- No seek-on-load, no `playerKey` remounts, no `loaded && hasFrame` pause gates

### Layout (evidence-based, minimal)

- **Single video slide renders outside the nested horizontal `ScrollView`**  
  Evidence: MediaCodec decode active + black UI until this change; after change, multi-frame screenshots + large `frame_delta`.

### Lifecycle only (background playback control)

- `shouldPlay = screenActive && inView && appActive && active`
- Always `muted` + `volume={0}` (unmute control removed)
- Scroll/blur: `silencePlayer` (pause + volume 0) — **no seek** on every visibility flip
- Leave Home: `stopPlayer` then unmount
- App background: silence
- CMS missing `videoPlayback` → default **autoplay** (hero creatives omit mode and otherwise stay paused behind a black shutter)
- Return to Home: optimistic `heroInView=true` then re-measure

## Verified results

### Android emulator (`sdk_gphone16k_x86_64`)

| Scenario | Result |
| --- | --- |
| Open Home – frames play (“AVOID POISON…” / carrot scenes) | **PASS** |
| Frame-to-frame delta while visible | **PASS** (`frame_delta` ~8.7M) |
| Scroll off – `AudioTrack` `state:paused`, `mutedState:clientVolume` | **PASS** |
| Navigate Categories – track idle / no started media | **PASS** |
| Return Home – frames again | **PASS** |
| Moringa card still shows poster + play | **PASS** |

### Physical device (`SM_E075F`, MediaTek)

Installed debug APK (release signature required uninstall first).

| Scenario | Result |
| --- | --- |
| Open Home – live hero frames + pause control | **PASS** (screenshot + logs `playing: true`) |
| Scroll off – `inView: false`, `AudioTrack` paused, muted | **PASS** |
| Leave Home – `screenActive: false`, unmount, `abandonAudioFocus` | **PASS** |
| Return Home – `playing: true`, volume 0 | **PASS** |

## Files

- `src/components/HeroCarousel.tsx`
- `src/screens/home/index.tsx`
