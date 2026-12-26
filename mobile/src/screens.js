// One function per stage of the check.

import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { FACTS, LINES, PRODUCT, factById } from '../../src/shared/policy.js';
import { AnswerArea, Button, Dots } from './parts';
import { colors, MARKS } from './theme';

/** Scrolling content with the buttons always in reach underneath. */
function Page({ children, footer }) {
  return (
    <>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.page}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      <View style={styles.footer}>{footer}</View>
    </>
  );
}

export function Start({ ui, lang, onStart }) {
  return (
    <Page footer={<Button title={ui.start} onPress={onStart} />}>
      <Text style={styles.tag}>
        {PRODUCT.name[lang]} · {PRODUCT.note[lang]}
      </Text>
      <Text accessibilityRole="header" style={styles.title}>{ui.tagline}</Text>
      {ui.steps.map(([title, text], i) => (
        <View key={title} style={[styles.card, styles.row]}>
          <View style={styles.number}><Text style={styles.numberText}>{i + 1}</Text></View>
          <View style={styles.fill}>
            <Text style={styles.strong}>{title}</Text>
            <Text style={styles.body}>{text}</Text>
          </View>
        </View>
      ))}
      <Text style={styles.small}>{ui.noAudio}</Text>
    </Page>
  );
}

export function Consent({ view, ui, lang, controller }) {
  const wait = !view.waiting && !view.speaking;
  return (
    <Page
      footer={
        <>
          <AnswerArea view={view} ui={ui} controller={controller} typing={false} />
          <View style={styles.row}>
            <Button title={ui.agree} disabled={wait} style={styles.fill} onPress={() => controller.answerConsent('yes')} />
            <Button title={ui.decline} tone="plain" disabled={wait} style={styles.fill} onPress={() => controller.answerConsent('no')} />
          </View>
        </>
      }
    >
      <Text accessibilityRole="header" style={styles.title}>{ui.consentTitle}</Text>
      <View style={styles.card}><Text style={styles.big}>{LINES.consent[lang]}</Text></View>
    </Page>
  );
}

export function PolicyCard({ view, ui, lang, controller }) {
  return (
    <Page footer={<Button title={ui.ready} onPress={controller.ready} />}>
      <View style={styles.policy}>
        <View style={styles.policyHead}>
          <Text style={styles.policyLabel}>{ui.yourPolicy}</Text>
          <Text accessibilityRole="header" style={styles.policyName}>{PRODUCT.name[lang]}</Text>
          <Text style={styles.policyNote}>{PRODUCT.note[lang]}</Text>
        </View>
        {FACTS.map((fact, i) => (
          <View
            key={fact.id}
            style={[styles.row, styles.policyFact, view.caption === fact.fact && styles.reading]}
          >
            <View style={styles.number}><Text style={styles.numberText}>{i + 1}</Text></View>
            <View style={styles.fill}>
              <Text style={styles.strong}>{fact.title[lang]}</Text>
              <Text style={styles.body}>{fact.fact[lang]}</Text>
            </View>
          </View>
        ))}
      </View>
    </Page>
  );
}

export function Questions({ view, ui, lang, controller }) {
  const fact = factById(view.factId);
  if (!fact) return null;
  const number = FACTS.indexOf(fact) + 1;
  const mark = view.verdict && MARKS[view.verdict.verdict];
  const reply = view.caption && view.caption !== fact.question && view.caption !== fact.explain;

  return (
    <Page footer={<AnswerArea view={view} ui={ui} controller={controller} />}>
      <Dots dots={view.dots} current={view.factId} />
      <View style={styles.question}>
        <Text style={styles.questionLabel}>
          {view.speaking ? ui.speakingNow : `${ui.question} ${number} / ${FACTS.length}`}
        </Text>
        <Text accessibilityRole="header" style={styles.questionText}>{fact.question[lang]}</Text>
      </View>

      {view.explaining && (
        <View style={[styles.card, { borderColor: colors.saffron }]}>
          <Text style={styles.explainTitle}>{ui.explainTitle}</Text>
          <Text style={styles.big}>{fact.explain[lang]}</Text>
        </View>
      )}
      {Boolean(view.transcript) && (
        <View style={styles.card}>
          <Text style={styles.label}>{ui.youSaid}</Text>
          <Text style={styles.big}>{view.transcript}</Text>
        </View>
      )}
      {reply && (
        <View
          accessibilityLiveRegion="polite"
          style={[styles.card, mark && { backgroundColor: mark.box, borderColor: mark.color }]}
        >
          <Text style={styles.strong}>
            {mark ? `${mark.symbol} ` : ''}
            {view.caption[lang]}
          </Text>
          {lang === 'en' && view.verdict && <Text style={styles.body}>{view.verdict.reason}</Text>}
        </View>
      )}
    </Page>
  );
}

export function Summary({ view, ui, lang, controller, onAgain }) {
  const understood = view.results.filter((r) => r.final === 'understood').length;
  const verified = view.status === 'verified';
  const sent = { saving: ui.saving, saved: ui.saved, failed: ui.notSaved }[view.saved] ?? '';

  return (
    <Page
      footer={
        <>
          {view.saved === 'failed' && <Button title={ui.sendAgain} onPress={controller.sendAgain} />}
          <Button title={ui.again} tone="plain" onPress={onAgain} />
        </>
      }
    >
      <View style={[styles.result, { backgroundColor: verified ? colors.good : colors.bad }]}>
        <Text style={styles.score}>{understood}/{view.results.length}</Text>
        <Text accessibilityRole="header" style={styles.resultTitle}>
          {verified ? `✓ ${ui.verified}` : `! ${ui.flagged}`}
        </Text>
        <Text style={styles.resultText}>{ui.understoodCount(understood)}</Text>
        <Text accessibilityLiveRegion="polite" style={styles.resultSmall}>
          {sent}
          {view.receipt?.id ? ` · ${view.receipt.id}` : ''}
        </Text>
      </View>
      {view.caption && <Text style={[styles.body, { textAlign: 'center' }]}>{view.caption[lang]}</Text>}
      {view.results.map((r) => {
        const mark = MARKS[r.final];
        return (
          <View key={r.factId} style={[styles.card, styles.resultRow, { borderLeftColor: mark.color }]}>
            <Text style={styles.strong}>{factById(r.factId).title[lang]}</Text>
            <Text style={[styles.outcome, { color: mark.color }]}>
              {mark.symbol} {ui.outcome[r.final]}
            </Text>
          </View>
        );
      })}
    </Page>
  );
}

export function Declined({ ui, lang, onAgain }) {
  return (
    <Page footer={<Button title={ui.again} onPress={onAgain} />}>
      <Text accessibilityRole="header" style={styles.title}>{ui.declinedTitle}</Text>
      <Text style={styles.big}>{LINES.declined[lang]}</Text>
    </Page>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', gap: 12 },
  page: { padding: 16, gap: 14 },
  footer: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8, gap: 10 },

  title: { fontSize: 32, lineHeight: 42, fontWeight: '800', color: colors.ink },
  big: { fontSize: 19, lineHeight: 28, color: colors.ink },
  strong: { fontSize: 18, lineHeight: 26, fontWeight: '700', color: colors.ink },
  body: { fontSize: 16, lineHeight: 24, color: colors.ink },
  small: { fontSize: 14, lineHeight: 21, color: colors.muted },
  label: { fontSize: 13, fontWeight: '700', color: colors.muted },
  tag: {
    alignSelf: 'flex-start',
    overflow: 'hidden',
    borderRadius: 14,
    backgroundColor: '#ffe3bb',
    paddingHorizontal: 12,
    paddingVertical: 5,
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.white,
    padding: 14,
  },
  number: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.saffron,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberText: { fontSize: 17, fontWeight: '800', color: colors.ink },

  policy: {
    borderRadius: 20,
    borderWidth: 2,
    borderColor: colors.ink,
    backgroundColor: colors.white,
    overflow: 'hidden',
  },
  policyHead: { backgroundColor: colors.ink, padding: 16 },
  policyLabel: { color: colors.saffron, fontSize: 13, fontWeight: '700' },
  policyName: { color: colors.white, fontSize: 23, lineHeight: 32, fontWeight: '800' },
  policyNote: { color: '#c9d1dc', fontSize: 14 },
  policyFact: { padding: 14, borderTopWidth: 1, borderTopColor: colors.line },
  reading: { backgroundColor: '#ffe9cc' },

  question: { borderRadius: 20, backgroundColor: colors.ink, padding: 18, gap: 6 },
  questionLabel: { color: colors.saffron, fontSize: 14, fontWeight: '700', textAlign: 'center' },
  questionText: {
    color: colors.white,
    fontSize: 21,
    lineHeight: 31,
    fontWeight: '800',
    textAlign: 'center',
  },
  explainTitle: { fontSize: 14, fontWeight: '700', color: colors.mid },

  result: { borderRadius: 20, padding: 20, alignItems: 'center', gap: 4 },
  score: { color: colors.white, fontSize: 48, fontWeight: '900' },
  resultTitle: { color: colors.white, fontSize: 25, lineHeight: 34, fontWeight: '800', textAlign: 'center' },
  resultText: { color: colors.white, fontSize: 17, textAlign: 'center' },
  resultSmall: { color: colors.white, fontSize: 14 },
  resultRow: { borderLeftWidth: 8, gap: 2 },
  outcome: { fontSize: 15, fontWeight: '700' },
});
