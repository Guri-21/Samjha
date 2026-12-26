import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { FACTS } from '../../src/shared/policy.js';
import { colors, MARKS } from './theme';
import { canListen } from './voice';

export function Button({ title, onPress, tone = 'main', disabled = false, style }) {
  const plain = tone === 'plain';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        plain && styles.buttonPlain,
        (disabled || pressed) && { opacity: disabled ? 0.4 : 0.75 },
        style,
      ]}
    >
      <Text style={[styles.buttonText, plain && { color: colors.ink }]}>{title}</Text>
    </Pressable>
  );
}

/** One circle per question, marked as each is settled. */
export function Dots({ dots, current }) {
  return (
    <View style={styles.dots}>
      {FACTS.map((fact, i) => {
        const mark = MARKS[dots[fact.id]];
        return (
          <View
            key={fact.id}
            accessible
            accessibilityLabel={`${i + 1}: ${dots[fact.id] ?? 'not answered'}`}
            style={[
              styles.dot,
              mark && { backgroundColor: mark.color, borderColor: mark.color },
              current === fact.id && styles.dotNow,
            ]}
          >
            <Text style={[styles.dotText, mark && { color: mark.on }]}>
              {mark ? mark.symbol : i + 1}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function MicIcon() {
  return (
    <View style={styles.micIcon}>
      <View style={styles.micHead} />
      <View style={styles.micCup} />
      <View style={styles.micStem} />
    </View>
  );
}

function statusText(view, ui) {
  if (view.checking) return ui.checking;
  if (view.speaking) return ui.speaking;
  if (view.listening) return ui.listening;
  if (view.waiting && view.mode === 'voice') return ui.tapToSpeak;
  return '';
}

/** The microphone, or the typing box when voice cannot be used. */
export function AnswerArea({ view, ui, controller, typing = true }) {
  const [draft, setDraft] = useState('');
  const canSend = view.waiting && Boolean(draft.trim());

  const send = () => {
    if (!canSend) return;
    Keyboard.dismiss();
    controller.submitTyped(draft);
    setDraft('');
  };

  return (
    <View style={styles.answer}>
      {view.mode === 'voice' && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={ui.tapToSpeak}
          accessibilityState={{ disabled: !view.waiting }}
          disabled={!view.waiting}
          onPress={controller.tapMic}
          style={[
            styles.mic,
            view.listening && styles.micOn,
            !view.waiting && { opacity: 0.4 },
          ]}
        >
          <MicIcon />
        </Pressable>
      )}

      {view.mode === 'typing' && typing && (
        <View style={styles.typing}>
          <TextInput
            accessibilityLabel={ui.typeHere}
            value={draft}
            onChangeText={setDraft}
            placeholder={ui.typeHere}
            placeholderTextColor={colors.muted}
            maxLength={600}
            multiline
            style={styles.input}
          />
          {view.micProblem && <Text style={styles.hint}>{ui.keyboardMic}</Text>}
          <Button title={ui.send} onPress={send} disabled={!canSend} />
        </View>
      )}

      <Text accessibilityLiveRegion="polite" style={styles.status}>
        {statusText(view, ui)}
      </Text>

      {canListen && typing && (
        <Pressable
          accessibilityRole="button"
          onPress={view.mode === 'voice' ? controller.useTyping : controller.useVoice}
          style={styles.switch}
        >
          <Text style={styles.switchText}>
            {view.mode === 'voice' ? ui.typeInstead : ui.useMic}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 56,
    justifyContent: 'center',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.ink,
    backgroundColor: colors.ink,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  buttonPlain: { backgroundColor: colors.white },
  buttonText: { color: colors.white, fontSize: 19, fontWeight: '700', textAlign: 'center' },

  dots: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  dot: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotNow: { borderColor: colors.ink, borderWidth: 3 },
  dotText: { fontSize: 17, fontWeight: '700', color: colors.muted },

  answer: { alignItems: 'center', gap: 8 },
  mic: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 6,
    borderColor: colors.paper,
  },
  micOn: { backgroundColor: colors.bad, borderColor: '#efc4c1' },
  micIcon: { alignItems: 'center' },
  micHead: { width: 18, height: 30, borderRadius: 9, backgroundColor: colors.white },
  micCup: {
    width: 34,
    height: 20,
    marginTop: -15,
    borderWidth: 3,
    borderTopWidth: 0,
    borderColor: colors.white,
    borderBottomLeftRadius: 17,
    borderBottomRightRadius: 17,
  },
  micStem: { width: 3, height: 8, backgroundColor: colors.white },

  typing: { width: '100%', gap: 8 },
  input: {
    minHeight: 72,
    maxHeight: 130,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.ink,
    backgroundColor: colors.white,
    color: colors.ink,
    fontSize: 18,
    padding: 14,
    textAlignVertical: 'top',
  },
  hint: { color: colors.muted, fontSize: 14 },
  status: { minHeight: 24, fontSize: 16, fontWeight: '600', color: colors.ink, textAlign: 'center' },
  switch: { minHeight: 44, justifyContent: 'center' },
  switchText: { fontSize: 16, color: colors.ink, textDecorationLine: 'underline' },
});
