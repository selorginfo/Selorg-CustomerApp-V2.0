import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AppState,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Pause, Volume2, VolumeX } from 'lucide-react-native';
import Video, { ViewType, type VideoRef } from 'react-native-video';
import Icon from './Icon';
import { colors } from '../theme';
import { useReduceMotion } from '../utils/useReduceMotion';
import type { VideoPlayback } from '../utils/videoUrl';

export interface HeroSlide {
  key: string;
  uri: string;
  /** `uri` is a video file and should play, not render as a photo. */
  video?: boolean;
  poster?: string;
  playback?: VideoPlayback;
  /** Still image failed to load — play this file instead. */
  fallbackVideo?: string;
}

interface Props {
  slides: HeroSlide[];
  width: number;
  height: number;
  onPress: (index: number) => void;
  /** ms between automatic advances; paused while the user is dragging. */
  intervalMs?: number;
  testID?: string;
  /** Home is the focused screen. Leaving it stops the player. */
  screenActive?: boolean;
  /** Hero is inside the visible viewport. Scrolling past pauses and mutes it. */
  inView?: boolean;
}

/** Paged hero banner carousel with dots; auto-advances unless reduce-motion is on. */
export default function HeroCarousel({
  slides,
  width,
  height,
  onPress,
  intervalMs = 4000,
  testID,
  screenActive = true,
  inView = true,
}: Props) {
  const reduceMotion = useReduceMotion();
  const scrollRef = useRef<ScrollView>(null);
  const [index, setIndex] = useState(0);
  const dragging = useRef(false);
  const count = slides.length;
  const hasVideo = slides.some(s => s.video);
  // Single video hero: skip nested horizontal ScrollView. On Android that
  // nesting recreates the TextureView surface mid-decode (log: "Discard frames
  // from previous generation") and leaves a permanent black hole while
  // ExoPlayer keeps running.
  const singleVideo = count === 1 && Boolean(slides[0]?.video);

  useEffect(() => {
    if (index >= count) setIndex(0);
  }, [count, index]);

  useEffect(() => {
    if (count < 2 || reduceMotion || hasVideo) return undefined;
    const t = setInterval(() => {
      if (dragging.current) return;
      setIndex(prev => {
        const next = (prev + 1) % count;
        scrollRef.current?.scrollTo({ x: next * width, animated: true });
        return next;
      });
    }, intervalMs);
    return () => clearInterval(t);
  }, [count, width, intervalMs, reduceMotion, hasVideo]);

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    dragging.current = false;
    const next = Math.round(e.nativeEvent.contentOffset.x / Math.max(width, 1));
    setIndex(Math.max(0, Math.min(count - 1, next)));
  };

  if (count === 0) return null;

  if (singleVideo) {
    const slide = slides[0]!;
    return (
      <View testID={testID} style={{ width, height }} collapsable={false}>
        <HeroFrame
          slide={slide}
          width={width}
          height={height}
          active
          screenActive={screenActive}
          inView={inView}
          reduceMotion={reduceMotion}
          label="Banner 1 of 1"
          onPress={() => onPress(0)}
        />
      </View>
    );
  }

  return (
    <View testID={testID}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        onScrollBeginDrag={() => {
          dragging.current = true;
        }}
        onMomentumScrollEnd={onMomentumEnd}
        style={{ width, height }}
      >
        {slides.map((s, i) => (
          <HeroFrame
            key={s.key}
            slide={s}
            width={width}
            height={height}
            active={i === index}
            screenActive={screenActive}
            inView={inView}
            reduceMotion={reduceMotion}
            label={`Banner ${i + 1} of ${count}`}
            onPress={() => onPress(i)}
          />
        ))}
      </ScrollView>
      {count > 1 ? (
        <View style={styles.dots} pointerEvents="none">
          {slides.map((s, i) => (
            <View key={s.key} style={[styles.dot, i === index && styles.dotOn]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function HeroFrame({
  slide,
  width,
  height,
  active,
  screenActive,
  inView,
  reduceMotion,
  label,
  onPress,
}: {
  slide: HeroSlide;
  width: number;
  height: number;
  active: boolean;
  screenActive: boolean;
  inView: boolean;
  reduceMotion: boolean;
  label: string;
  onPress: () => void;
}) {
  const [playFallback, setPlayFallback] = useState(false);
  const videoUri = slide.video ? slide.uri : playFallback ? slide.fallbackVideo : undefined;

  if (videoUri) {
    return (
      <View style={[{ width, height }, styles.videoFill]} collapsable={false}>
        <HeroVideo
          uri={videoUri}
          poster={slide.poster}
          playback={slide.playback}
          active={active}
          screenActive={screenActive}
          inView={inView}
          reduceMotion={reduceMotion}
        />
      </View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      style={{ width, height }}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Image
        source={{ uri: slide.uri }}
        style={styles.image}
        resizeMode="cover"
        onError={() => {
          if (slide.fallbackVideo) setPlayFallback(true);
        }}
      />
    </Pressable>
  );
}

/** Force silence without touching seek/surface — used on scroll-away and blur. */
function silencePlayer(player: VideoRef | null | undefined) {
  if (!player) return;
  try {
    player.setVolume(0);
  } catch {
    /* native player may already be torn down */
  }
  try {
    player.pause();
  } catch {
    /* ignore */
  }
}

/** Full stop before unmount (leave Home / slide change). */
function stopPlayer(player: VideoRef | null | undefined) {
  silencePlayer(player);
  if (!player) return;
  try {
    player.seek(0);
  } catch {
    /* ignore */
  }
}

/**
 * Rendering matches the last known-good commit (775e0a0): TextureView,
 * contain, simple source. Lifecycle (focus / viewport / AppState) only
 * drives paused + mute — it must not remount or gate on first-frame flags.
 */
function HeroVideo({
  uri,
  poster,
  playback,
  active,
  screenActive,
  inView,
  reduceMotion,
}: {
  uri: string;
  poster?: string;
  playback?: VideoPlayback;
  active: boolean;
  screenActive: boolean;
  inView: boolean;
  reduceMotion: boolean;
}) {
  // CMS often omits videoPlayback on hero creatives. Default to autoplay so we
  // do not sit paused behind a black TextureView shutter.
  const mode = playback?.mode ?? 'autoplay';
  const loop = playback?.loop ?? true;
  const preferMuted = Boolean(playback?.muted);
  const canAutoplay = !reduceMotion && (mode === 'autoplay' || mode === 'hover');
  const videoRef = useRef<VideoRef>(null);
  const [silent, setSilent] = useState(preferMuted);
  const [started, setStarted] = useState(canAutoplay);
  const [ended, setEnded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  /**
   * Keep the native player mounted while Home is focused and this slide is
   * current, even when scrolled away or backgrounded. Unmounting before pause
   * was leaving Android audio running. Destroy only after leaving Home / the
   * slide, and only after pause+seek have run against a live ref.
   */
  const wantMount = screenActive && active && !failed;
  const [mountPlayer, setMountPlayer] = useState(wantMount);
  const shouldPlay = screenActive && inView && appActive && active;
  const playing = shouldPlay && started && !ended;
  // Audible only while the hero is actually playing on-screen. Off-screen /
  // background / other tabs force silence so nothing leaks in the background.
  const audible = playing && !silent;

  useEffect(() => {
    const sub = AppState.addEventListener('change', next => {
      const foreground = next === 'active';
      setAppActive(foreground);
      if (!foreground) silencePlayer(videoRef.current);
    });
    return () => sub.remove();
  }, []);

  useLayoutEffect(() => {
    if (wantMount) {
      setMountPlayer(true);
      return undefined;
    }
    stopPlayer(videoRef.current);
    const t = setTimeout(() => setMountPlayer(false), 0);
    return () => clearTimeout(t);
  }, [wantMount]);

  // Scroll away / leave focus: pause + mute only. Do not seek — seeking on
  // every visibility flip races TextureView and can leave a black surface.
  useEffect(() => {
    if (!shouldPlay) {
      silencePlayer(videoRef.current);
      return;
    }
    if (canAutoplay) {
      setStarted(true);
      setEnded(false);
    }
    try {
      videoRef.current?.setVolume(silent ? 0 : 1);
    } catch {
      /* ignore */
    }
  }, [shouldPlay, canAutoplay, silent]);

  useEffect(() => {
    const ref = videoRef;
    return () => {
      stopPlayer(ref.current);
    };
  }, []);

  const togglePlay = () => {
    if (ended) {
      videoRef.current?.seek(0);
      setEnded(false);
      setStarted(true);
      return;
    }
    setStarted(value => !value);
  };

  if (!mountPlayer) {
    if (poster) return <Image source={{ uri: poster }} style={styles.videoFill} resizeMode="contain" />;
    return <View style={styles.videoFill} />;
  }

  if (failed) {
    if (poster) return <Image source={{ uri: poster }} style={styles.videoFill} resizeMode="contain" />;
    return <View style={styles.videoFill} />;
  }

  return (
    <View style={styles.videoFill}>
      {/* RN Video poster is unreliable on Android TextureView; keep a real still under the player. */}
      {poster ? (
        <Image source={{ uri: poster }} style={styles.posterUnder} resizeMode="contain" />
      ) : null}
      <Video
        ref={videoRef}
        source={{ uri }}
        style={styles.videoFill}
        resizeMode="contain"
        viewType={ViewType.TEXTURE}
        repeat={loop}
        muted={!audible}
        volume={audible ? 1 : 0}
        paused={!playing}
        controls={false}
        poster={poster ? { source: { uri: poster }, resizeMode: 'contain' } : undefined}
        playInBackground={false}
        playWhenInactive={false}
        preventsDisplaySleepDuringVideoPlayback={false}
        ignoreSilentSwitch="ignore"
        mixWithOthers="mix"
        disableFocus
        shutterColor="transparent"
        pointerEvents="none"
        onLoad={() => {
          try {
            // Effect syncs volume with silent/playing; seed unmuted when on-screen.
            videoRef.current?.setVolume(shouldPlay && !silent ? 1 : 0);
          } catch {
            /* ignore */
          }
        }}
        onEnd={() => {
          if (!loop) setEnded(true);
        }}
        onError={error => {
          if (__DEV__) console.warn('[hero-video] onError', uri, error);
          setFailed(true);
        }}
      />
      <View style={styles.miniBar}>
        <Pressable
          style={styles.miniBtn}
          onPress={togglePlay}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={playing ? 'Pause video' : 'Play video'}
        >
          {playing ? (
            <Pause size={12} color={colors.white} fill={colors.white} />
          ) : (
            <Icon name="play" size={12} color={colors.white} fill={colors.white} />
          )}
        </Pressable>
        <Pressable
          style={styles.miniBtn}
          onPress={() => setSilent(value => !value)}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={silent ? 'Unmute video' : 'Mute video'}
        >
          {silent ? <VolumeX size={12} color={colors.white} /> : <Volume2 size={12} color={colors.white} />}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', height: '100%' },
  videoFill: { width: '100%', height: '100%', backgroundColor: '#000' },
  posterUnder: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  miniBar: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    flexDirection: 'row',
    gap: 6,
  },
  miniBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.55)' },
  dotOn: { width: 16, backgroundColor: colors.white },
});
