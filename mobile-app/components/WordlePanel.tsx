import React, { type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

export type PanelPalette = {
  bg: string; panel: string; surface: string; border: string;
  text: string; muted: string; subtle: string; accent: string; overlay: string;
};

export function WordlePanel({ visible, close, title, caption, section, palette, children, footer }: {
  visible: boolean; close: () => void; title: string; caption?: string; section: string;
  palette: PanelPalette; children: ReactNode; footer?: ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={styles.layer}>
        <Pressable accessibilityElementsHidden importantForAccessibility="no"
          onPress={close} style={[StyleSheet.absoluteFill, { backgroundColor: palette.overlay }]} />
        <View accessibilityViewIsModal style={[styles.panel, { backgroundColor: palette.panel, borderColor: palette.border }]}>
          <View style={[styles.header, { borderColor: palette.border }]}>
            <View style={styles.headerCopy}>
              <Text style={[styles.eyebrow, { color: palette.accent }]}>{section}</Text>
              <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{title}</Text>
              {!!caption && <Text style={[styles.caption, { color: palette.muted }]}>{caption}</Text>}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Close ${title}`} onPress={close}
              style={({ pressed }) => [styles.close, { backgroundColor: palette.surface, borderColor: palette.border, opacity: pressed ? .7 : 1 }]}>
              <Text style={[styles.closeText, { color: palette.text }]}>×</Text>
            </Pressable>
          </View>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">{children}</ScrollView>
          {footer && <View style={[styles.footer, { borderColor: palette.border }]}>{footer}</View>}
        </View>
      </View>
    </Modal>
  );
}

export function PanelSection({ label, palette, children }: { label: string; palette: PanelPalette; children: ReactNode }) {
  return <View style={[styles.section, { backgroundColor: palette.surface, borderColor: palette.border }]}>
    <Text accessibilityRole="header" style={[styles.sectionLabel, { color: palette.text }]}>{label}</Text>
    {children}
  </View>;
}

export function PanelChoice({ label, active, onPress, palette }: {
  label: string; active: boolean; onPress: () => void; palette: PanelPalette;
}) {
  return <Pressable accessibilityRole="radio" aria-checked={active} accessibilityState={{ checked: active }} onPress={onPress}
    style={({ pressed }) => [styles.pill, { backgroundColor: active ? palette.accent : palette.surface, borderColor: active ? palette.accent : palette.border, opacity: pressed ? .78 : 1 }]}>
    <Text style={[styles.pillText, { color: active ? (palette.bg === '#0D1915' ? '#0A1E12' : '#fff') : palette.subtle }]}>{label}</Text>
  </Pressable>;
}

export function PanelAction({ label, hint, onPress, palette, disabled = false }: {
  label: string; hint?: string; onPress: () => void; palette: PanelPalette; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} accessibilityLabel={label} accessibilityHint={hint} disabled={disabled}
    onPress={onPress} style={({ pressed }) => [styles.action, { borderColor: palette.border, opacity: pressed ? .72 : disabled ? .55 : 1 }]}>
    <View style={styles.headerCopy}>
      <Text style={[styles.actionTitle, { color: palette.text }]}>{label}</Text>
      {!!hint && <Text style={[styles.caption, { color: palette.muted }]}>{hint}</Text>}
    </View>
    <Text aria-hidden style={[styles.arrow, { color: palette.accent }]}>›</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  layer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 20 },
  panel: { width: '100%', maxWidth: 650, maxHeight: '94%', overflow: 'hidden', borderWidth: 1, borderRadius: 24, elevation: 10, boxShadow: '0 18px 56px rgba(0,0,0,.2)' },
  header: { flexDirection: 'row', gap: 14, paddingHorizontal: 20, paddingVertical: 17, alignItems: 'flex-start', borderBottomWidth: 1 },
  headerCopy: { flex: 1, minWidth: 0, gap: 4 },
  eyebrow: { fontSize: 10, letterSpacing: 2, fontWeight: '800' },
  title: { fontSize: 28, lineHeight: 32, fontWeight: '800', letterSpacing: -.7 },
  caption: { fontSize: 13, lineHeight: 19 },
  close: { width: 44, height: 44, borderWidth: 1, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 25, lineHeight: 29 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { padding: 16, gap: 13 },
  footer: { padding: 15, borderTopWidth: 1 },
  section: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  sectionLabel: { fontSize: 15, fontWeight: '800' },
  pill: { minHeight: 40, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 11, paddingHorizontal: 12 },
  pillText: { fontSize: 13, fontWeight: '700' },
  action: { minHeight: 46, justifyContent: 'space-between', flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 5 },
  actionTitle: { fontSize: 15, fontWeight: '700' },
  arrow: { fontSize: 22, lineHeight: 24, fontWeight: '700' },
});
