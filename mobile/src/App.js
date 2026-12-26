import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, initialWindowMetrics } from 'react-native-safe-area-context';
import { createController, createView } from '../../src/shared/controller.js';
import { createApi } from './api';
import { Consent, Declined, PolicyCard, Questions, Start, Summary } from './screens';
import { UI } from './strings';
import { colors } from './theme';
import * as voice from './voice';

const LANGUAGES = [
  ['en', 'English'],
  ['hi', 'हिंदी'],
];

const firstView = createView(voice.canListen);

export default function App() {
  const [lang, setLang] = useState('en');
  const [view, setView] = useState(firstView);
  const [server, setServer] = useState('waking');
  const [controller, setController] = useState(null);
  const langRef = useRef(lang);
  const running = useRef(null);
  const [api] = useState(() => createApi(setServer));
  const ui = UI[lang];

  // The free server sleeps when unused, so start waking it straight away.
  useEffect(() => {
    api.wake();
    return () => running.current?.cancel();
  }, [api]);

  const chooseLang = (next) => {
    langRef.current = next;
    setLang(next);
  };

  const start = () => {
    running.current?.cancel();
    setView(firstView);
    const next = createController({
      update: setView,
      getLang: () => langRef.current,
      assignment: {},
      voice,
      post: api.post,
      score: api.score,
    });
    running.current = next;
    setController(next);
    next.run();
  };

  const props = { view, ui, lang, controller };

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.screen}>
        <KeyboardAvoidingView behavior="padding" style={styles.fill}>
          <View style={styles.header}>
            <Text style={styles.logo}>
              Samjha <Text style={styles.logoHindi}>समझा</Text>
            </Text>
            <View style={styles.languages}>
              {LANGUAGES.map(([code, name]) => (
                <Pressable
                  key={code}
                  accessibilityRole="button"
                  accessibilityState={{ selected: lang === code }}
                  onPress={() => chooseLang(code)}
                  style={[styles.language, lang === code && styles.languageOn]}
                >
                  <Text style={[styles.languageText, lang === code && { color: colors.white }]}>
                    {name}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.fill}>
            {view.stage === 'start' && <Start {...props} onStart={start} />}
            {view.stage === 'consent' && <Consent {...props} />}
            {view.stage === 'card' && <PolicyCard {...props} />}
            {view.stage === 'questions' && <Questions {...props} />}
            {view.stage === 'summary' && <Summary {...props} onAgain={start} />}
            {view.stage === 'declined' && <Declined {...props} onAgain={start} />}
          </View>

          {view.stage === 'start' && <Text style={styles.server}>{ui[server]}</Text>}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.paper },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  logo: { fontSize: 23, fontWeight: '900', color: colors.ink },
  logoHindi: { fontWeight: '600', color: colors.muted },
  languages: {
    flexDirection: 'row',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: colors.ink,
    backgroundColor: colors.white,
    overflow: 'hidden',
  },
  language: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14 },
  languageOn: { backgroundColor: colors.ink },
  languageText: { fontSize: 15, fontWeight: '700', color: colors.ink },
  server: { paddingHorizontal: 16, paddingBottom: 8, textAlign: 'center', fontSize: 13, color: colors.muted },
});
