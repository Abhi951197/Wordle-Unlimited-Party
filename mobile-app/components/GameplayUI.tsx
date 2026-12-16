import React, { ReactNode } from 'react';
import {
  Modal, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';

export const GAME_TONES = {
  dark: {
    panel: '#162B22', secondary: '#20372D', border: '#3C584B', ink: '#F0FAF2',
    muted: '#B8D0C1', mint: '#9EF1B3', mintInk: '#123623', softMint: '#244A35',
    warn: '#F3CE84', softWarn: '#43351C', danger: '#FFC1B4', backdrop: 'rgba(5,13,9,0.74)',
  },
  light: {
    panel: '#FFFFFF', secondary: '#F0F7F1', border: '#9BB8A5', ink: '#183627',
    muted: '#456453', mint: '#215A3A', mintInk: '#FFFFFF', softMint: '#DCEEDD',
    warn: '#75510D', softWarn: '#FFF2D4', danger: '#9C2B16', backdrop: 'rgba(18,38,28,0.38)',
  },
} as const;

export type GameplayTone = (typeof GAME_TONES)[keyof typeof GAME_TONES];

export function GameButton({
  children, onPress, tone, kind = 'secondary', disabled = false, flexible = false, busy = false,
}: {
  children: ReactNode; onPress: () => void; tone: GameplayTone;
  kind?: 'primary' | 'secondary' | 'danger'; disabled?: boolean; flexible?: boolean; busy?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled, busy }} onPress={onPress}
      style={({ pressed }) => [
        gameStyles.button,
        { backgroundColor: kind === 'primary' ? tone.mint : tone.secondary, borderColor: kind === 'primary' ? tone.mint : tone.border },
        flexible && gameStyles.flexButton,
        (pressed || disabled) && gameStyles.dimmed,
      ]}>
      <Text style={[gameStyles.buttonText, { color: kind === 'primary' ? tone.mintInk : kind === 'danger' ? tone.danger : tone.ink }]}>
        {children}
      </Text>
    </Pressable>
  );
}

export function GameSheet({
  visible, title, eyebrow, onClose, tone, children,
}: {
  visible: boolean; title: string; eyebrow: string; onClose: () => void; tone: GameplayTone; children: ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[gameStyles.modalRoot, { backgroundColor: tone.backdrop }]}>
        <Pressable accessible={false} onPress={onClose} style={StyleSheet.absoluteFill} />
        <View accessibilityViewIsModal style={[gameStyles.sheet, { backgroundColor: tone.panel, borderColor: tone.border }]}>
          <View style={gameStyles.sheetHeader}>
            <View style={gameStyles.flex}>
              <Text style={[gameStyles.eyebrow, { color: tone.muted }]}>{eyebrow}</Text>
              <Text accessibilityRole="header" style={[gameStyles.sheetTitle, { color: tone.ink }]}>{title}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close dialog" onPress={onClose}
              style={[gameStyles.close, { borderColor: tone.border, backgroundColor: tone.secondary }]}>
              <Text style={{ color: tone.ink, fontSize: 22, lineHeight: 24 }}>×</Text>
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled contentContainerStyle={gameStyles.sheetContent}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function GameTag({children, tone}: {children: ReactNode; tone: GameplayTone}) {
  return <Text style={[gameStyles.tag, { backgroundColor: tone.softMint, color: tone.ink }]}>{children}</Text>;
}

export const gameStyles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  flow: { width: '100%', maxWidth: 780, alignSelf: 'center', flexGrow: 1, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 24, gap: 15 },
  hero: { gap: 8, padding: 17, borderWidth: 1, borderRadius: 20 },
  heading: { fontSize: 31, letterSpacing: -0.9, lineHeight: 34, fontWeight: '900' },
  title: { fontSize: 19, fontWeight: '900', letterSpacing: -0.35 },
  body: { fontSize: 14, lineHeight: 21, fontWeight: '500' },
  small: { fontSize: 12, lineHeight: 17, fontWeight: '600' },
  eyebrow: { fontSize: 10, fontWeight: '900', letterSpacing: 1.45, textTransform: 'uppercase' },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  headerControls: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tool: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 11, paddingHorizontal: 6, borderWidth: 1 },
  toolText: { fontSize: 18, fontWeight: '800', lineHeight: 21 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7 },
  stack: { gap: 9 },
  split: { flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  option: { flexDirection: 'row', alignItems: 'center', minHeight: 63, gap: 12, padding: 11, borderWidth: 1, borderRadius: 13 },
  optionMark: { width: 36, height: 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  optionMarkText: { fontWeight: '900', fontSize: 13 },
  tag: { overflow: 'hidden', paddingVertical: 5, paddingHorizontal: 8, fontSize: 10, fontWeight: '800', borderRadius: 8, alignSelf: 'flex-start' },
  button: { minHeight: 45, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 13, fontWeight: '800', textAlign: 'center' },
  flexButton: { flex: 1 },
  dimmed: { opacity: 0.63 },
  formField: { minHeight: 46, paddingHorizontal: 11, fontSize: 16, borderWidth: 1, borderRadius: 12 },
  codeInput: { flex: 1, minWidth: 90, letterSpacing: 3, fontWeight: '800' },
  code: { fontSize: 32, fontWeight: '900', letterSpacing: 5, fontVariant: ['tabular-nums'] },
  modalRoot: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 12 },
  sheet: { width: '100%', maxWidth: 530, maxHeight: '94%', borderRadius: 21, borderWidth: 1, overflow: 'hidden' },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 17, paddingTop: 15, paddingBottom: 10, gap: 10 },
  sheetTitle: { fontSize: 26, fontWeight: '900', letterSpacing: -0.65, marginTop: 3 },
  sheetContent: { gap: 12, paddingHorizontal: 17, paddingBottom: 18 },
  close: { minWidth: 44, minHeight: 44, borderRadius: 11, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  progress: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  progressDot: { width: 7, height: 7, borderRadius: 6 },
  gameSurface: { width: '100%', maxWidth: 585, alignSelf: 'center', flex: 1, alignItems: 'center', minHeight: 0 },
  gameWorkspace: { flex: 1, width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 9, paddingTop: 5, paddingBottom: 8, gap: 5 },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, width: '100%', maxWidth: 420, minHeight: 36, paddingHorizontal: 2 },
  statusText: { fontSize: 11, fontWeight: '800' },
  inviteBox: { gap: 8, padding: 13, borderWidth: 1, borderRadius: 13 },
  player: { minHeight: 43, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, borderWidth: 1, flexDirection: 'row', gap: 8, alignItems: 'center' },
  avatar: { width: 29, textAlign: 'center', fontSize: 19 },
  playerRail: { gap: 6, paddingBottom: 3 },
  chatList: { maxHeight: 220 },
  chatContent: { gap: 8, paddingVertical: 4 },
  bubble: { borderWidth: 1, borderRadius: 13, paddingHorizontal: 10, paddingVertical: 7, maxWidth: '86%', gap: 3 },
  chatSend: { minWidth: 48 },
  resultMiniBoard: { gap: 3, alignSelf: 'flex-start' },
  resultMiniRow: { flexDirection: 'row', gap: 3 },
  resultMiniCell: { width: 11, height: 11, borderRadius: 3 },
});
