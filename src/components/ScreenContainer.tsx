import React, { ReactNode } from 'react';
import { KeyboardAvoidingView, StyleSheet, View, ViewStyle } from 'react-native';
import { SafeAreaView, Edge } from 'react-native-safe-area-context';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';

interface Props {
  children: ReactNode;
  edges?: Edge[];
  style?: ViewStyle;
  background?: string;
  /**
   * Lift content above the on-screen keyboard. On by default so every screen
   * gets it — each screen with a TextInput renders through this container.
   *
   * targetSdk 36 makes the manifest's `adjustResize` a no-op: edge-to-edge is
   * enforced from Android 15, so the window no longer shrinks when the IME
   * opens and inputs end up behind the keyboard. `behavior="padding"` derives
   * the inset from JS keyboard events instead, which is correct on every API
   * level — where `adjustResize` still resizes (Android < 15) and on iOS, the
   * measured overlap is already 0, so no extra padding is applied.
   */
  keyboardAvoiding?: boolean;
  /** Extra offset when a fixed header sits above the avoided area. */
  keyboardVerticalOffset?: number;
  /**
   * On tablets, center a readable column instead of stretching the phone layout.
   * Home is full-bleed and does not use this container. Set false for a screen
   * that must paint edge to edge (maps, galleries).
   */
  readable?: boolean;
}

export default function ScreenContainer({
  children,
  edges = ['top'],
  style,
  background = '#FFFFFF',
  keyboardAvoiding = true,
  keyboardVerticalOffset = 0,
  readable = true,
}: Props) {
  const { contentMaxWidth, isTablet, insets } = useResponsiveLayout();
  const padLeft = edges.includes('left') ? 0 : insets.left;
  const padRight = edges.includes('right') ? 0 : insets.right;
  const column: ViewStyle =
    readable && isTablet && contentMaxWidth
      ? { flex: 1, width: '100%', maxWidth: contentMaxWidth, alignSelf: 'center' }
      : styles.flex;

  return (
    <SafeAreaView edges={edges} style={[styles.flex, { backgroundColor: background }, style]}>
      <View style={[styles.flex, padLeft || padRight ? { paddingLeft: padLeft, paddingRight: padRight } : null]}>
        {keyboardAvoiding ? (
          <KeyboardAvoidingView
            style={column}
            behavior="padding"
            keyboardVerticalOffset={keyboardVerticalOffset}
          >
            {children}
          </KeyboardAvoidingView>
        ) : (
          <View style={column}>{children}</View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
