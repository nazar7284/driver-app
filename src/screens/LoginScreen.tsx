import React, { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DEMO_LOGIN } from '../api/mockServer';
import { useStore } from '../state/store';
import { colors, fonts, space } from '../theme';
import { PrimaryButton, SignPanel } from '../ui/components';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const looksLikePhone = (v: string) => v.replace(/\D/g, '').length >= 7 && /^[+\d\s()-]+$/.test(v);

export function LoginScreen() {
  const { login } = useStore();
  const insets = useSafeAreaInsets();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const submit = async () => {
    const id = identifier.trim();
    if (!EMAIL.test(id) && !looksLikePhone(id)) {
      setError('Enter the phone number or email you were given.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await login(id, password);
    } catch (e) {
      setError(
        (e as Error).message === 'Offline'
          ? 'No connection. Check your signal and try again.'
          : (e as Error).message,
      );
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.wrap, { paddingTop: insets.top + 48, paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.mark}>Waybill</Text>
        <Text style={styles.lede}>Your jobs for the day, and where each one stands.</Text>

        <SignPanel style={{ marginTop: space.xxl }}>
          <Text style={styles.label}>Phone or email</Text>
          <TextInput
            value={identifier}
            onChangeText={setIdentifier}
            style={styles.input}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="username"
            autoComplete="username"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
            placeholder="name@company.com or +48 600 100 014"
            placeholderTextColor={colors.muted}
          />
          <Text style={[styles.label, { marginTop: space.lg }]}>Password</Text>
          <View style={styles.pwRow}>
            <TextInput
              ref={passwordRef}
              value={password}
              onChangeText={setPassword}
              style={[styles.input, { flex: 1, borderWidth: 0, height: 52 }]}
              secureTextEntry={!showPassword}
              textContentType="password"
              autoComplete="password"
              returnKeyType="go"
              onSubmitEditing={submit}
              placeholderTextColor={colors.muted}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowPassword((v) => !v)}
              style={styles.show}
            >
              <Text style={styles.showText}>{showPassword ? 'Hide' : 'Show'}</Text>
            </Pressable>
          </View>

          {error && (
            <Text accessibilityLiveRegion="polite" style={styles.error}>
              {error}
            </Text>
          )}

          <View style={{ marginTop: space.xl }}>
            <PrimaryButton label="Log in" onPress={submit} busy={busy} />
          </View>
        </SignPanel>

        <Pressable
          onPress={() => {
            setIdentifier(DEMO_LOGIN.identifier);
            setPassword(DEMO_LOGIN.password);
            setError(null);
          }}
          style={styles.demo}
        >
          <Text style={styles.demoText}>Fill in the demo login</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: space.xl, maxWidth: 520, width: '100%', alignSelf: 'center' },
  mark: { fontFamily: fonts.display, fontSize: 84, lineHeight: 84, color: colors.yellow, letterSpacing: 0.5 },
  lede: { fontFamily: fonts.body, fontSize: 20, color: colors.muted, marginTop: space.sm, maxWidth: 320 },
  label: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text, marginBottom: space.sm },
  input: {
    height: 56,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.hairline,
    backgroundColor: colors.bg,
    paddingHorizontal: space.md,
    fontFamily: fonts.bodyMed,
    fontSize: 18,
    color: colors.text,
  },
  pwRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.hairline,
    backgroundColor: colors.bg,
    height: 56,
  },
  show: { height: 56, minWidth: 64, alignItems: 'center', justifyContent: 'center' },
  showText: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.yellow },
  error: { fontFamily: fonts.bodyMed, fontSize: 16, color: colors.alert, marginTop: space.md },
  demo: { minHeight: 56, alignItems: 'center', justifyContent: 'center', marginTop: space.lg },
  demoText: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.muted, textDecorationLine: 'underline' },
});
