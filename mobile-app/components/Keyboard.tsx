import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';

interface KeyboardProps {
  light?: boolean;
  onKeyPress: (key: string) => void;
  onEnter: () => void;
  onDelete: () => void;
  letterStates: Record<string, 'correct' | 'present' | 'absent' | 'empty' | 'banned'>;
}

const ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['DEL', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'ENTER'],
];

const KEY_BG: Record<string, string> = {
  correct: '#226B44',
  present: '#F4CD72',
  absent: '#23303A',
  banned: '#23303A',
  empty: '#465865',
};

const KEY_TEXT: Record<string, string> = {
  correct: '#ffffff',
  present: '#111827',
  absent: '#C3CED7',
  banned: '#C3CED7',
  empty: '#ffffff',
};

const LIGHT_KEY_BG: Record<string, string> = {
  ...KEY_BG, empty: '#DCEAE0', absent: '#909E95', banned: '#909E95',
};
const LIGHT_KEY_TEXT: Record<string, string> = {
  ...KEY_TEXT, empty: '#163427', absent: '#132820', banned: '#132820',
};
export const Keyboard: React.FC<KeyboardProps> = ({
  onKeyPress, onEnter, onDelete, letterStates, light = false,
}) => {
  const { width, height } = useWindowDimensions();
  const keyboardWidth = Math.min(width - 18, 420);
  const keyGap = width < 380 ? 4 : 5;
  const wideRatio = 1.65;
  const rowOneFit = (keyboardWidth - keyGap * 9) / 10;
  const actionRowFit = (keyboardWidth - keyGap * 8) / (7 + wideRatio * 2);
  const normalKeyWidth = Math.max(16, Math.floor(Math.min(rowOneFit, actionRowFit)));
  const keyHeight = Math.max(38, Math.min(54, Math.floor(height * 0.058)));
  const wideKeyWidth = Math.floor(normalKeyWidth * wideRatio);

  const backgrounds = light ? LIGHT_KEY_BG : KEY_BG;
  const foregrounds = light ? LIGHT_KEY_TEXT : KEY_TEXT;
  return (
    <View style={[styles.keyboard, { maxWidth: keyboardWidth }]}>
      {ROWS.map((row, rowIndex) => (
        <View key={rowIndex} style={[styles.row, { gap: keyGap }]}>
          {row.map((key) => {
            const isEnter = key === 'ENTER';
            const isDel = key === 'DEL';
            const state = (!isEnter && !isDel) ? (letterStates[key] ?? 'empty') : 'empty';
            const isBanned = state === 'banned';

            return (
              <TouchableOpacity
                key={key}
                accessibilityRole="button"
                accessibilityLabel={isDel ? 'Delete letter' : isEnter ? 'Submit guess' : key}
                accessibilityHint={state === 'correct' ? 'Correct position' : state === 'present' ? 'In the word' : state === 'absent' ? 'Not in the word' : isBanned ? 'Unavailable at this difficulty' : undefined}
                accessibilityState={{ disabled: isBanned }}
                disabled={isBanned}
                activeOpacity={isBanned ? 1 : 0.68}
                style={[
                  styles.key,
                  { width: isEnter || isDel ? wideKeyWidth : normalKeyWidth, height: keyHeight },
                  { backgroundColor: backgrounds[state] ?? backgrounds.empty, borderColor: light ? '#9BB8A5' : 'rgba(255,255,255,0.09)' },
                  isEnter && styles.enterKey,
                  isBanned && styles.bannedKey,
                ]}
                onPress={() => {
                  if (isEnter) onEnter();
                  else if (isDel) onDelete();
                  else onKeyPress(key);
                }}
              >
                <Text
                  style={[
                    styles.keyText,
                    (isEnter || isDel) && styles.actionText,
                    { color: isEnter ? '#FFFFFF' : (foregrounds[state] ?? foregrounds.empty) },
                  ]}
                >
                  {isDel ? '⌫' : key}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  keyboard: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    gap: 6,
    paddingBottom: 4,
  },
  row: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
  },
  key: {
    paddingHorizontal: 4,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  enterKey: { backgroundColor: '#226B44' },
  bannedKey: { opacity: 0.66 },
  keyText: {
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0,
  },
  actionText: {
    fontSize: 12,
    fontWeight: '900',
  },
});
