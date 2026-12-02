import React, { useState } from 'react';
import { Linking, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ScreenProps } from '../navigation';
import { useStore } from '../state/store';
import { TAP, colors, fonts, space } from '../theme';
import { ConfirmSheet, PrimaryButton, SecondaryButton, SignPanel } from '../ui/components';

export function SettingsScreen({ navigation }: ScreenProps<'Settings'>) {
  const { state, syncState, refresh, logout, debug } = useStore();
  const insets = useSafeAreaInsets();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const unsent = state.outbox.length;
  const dispatcher = state.session?.dispatcher;

  const last = state.lastSyncAt ? new Date(state.lastSyncAt) : null;
  const lastLabel = last
    ? `${String(last.getHours()).padStart(2, '0')}:${String(last.getMinutes()).padStart(2, '0')}`
    : 'never';

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + 40 }}>
        <View style={{ paddingHorizontal: space.lg }}>
          <SecondaryButton label="Back" onPress={() => navigation.goBack()} />
        </View>
        <Text style={styles.title}>Menu</Text>

        <SignPanel style={styles.block}>
          <Text style={styles.h}>{state.session?.driver.name}</Text>
          <Text style={styles.p}>Driver {state.session?.driver.id}</Text>
          {!!dispatcher?.phone && (
            <View style={{ marginTop: space.lg }}>
              <PrimaryButton
                label={`Call ${dispatcher.name}`}
                onPress={() => Linking.openURL(`tel:${dispatcher.phone.replace(/\s/g, '')}`)}
              />
            </View>
          )}
        </SignPanel>

        <SignPanel style={styles.block}>
          <Text style={styles.h}>Connection</Text>
          <Text style={styles.p}>
            {syncState === 'offline' ? 'No connection right now.' : 'Connected.'} Last update at {lastLabel}.
          </Text>
          <Text style={styles.p}>
            {unsent ? `${unsent} update${unsent > 1 ? 's' : ''} waiting to be sent.` : 'Nothing waiting to be sent.'}
          </Text>
          <View style={{ marginTop: space.md }}>
            <SecondaryButton label="Update now" onPress={refresh} />
          </View>
        </SignPanel>

        <SignPanel style={styles.block}>
          <Text style={styles.h}>Demo tools</Text>
          <Text style={styles.p}>For the reviewer. Not part of the driver’s app.</Text>
          <View style={{ marginTop: space.md, gap: space.sm }}>
            <SecondaryButton label="Simulate a dispatcher change" onPress={debug.simulateDispatcherChange} />
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Simulate no signal</Text>
              <Switch
                value={debug.offline}
                onValueChange={debug.setOffline}
                trackColor={{ true: colors.yellow, false: colors.hairline }}
                thumbColor={colors.text}
              />
            </View>
          </View>
        </SignPanel>

        <View style={[styles.block, { marginTop: space.xl }]}>
          <SecondaryButton label="Log out" danger onPress={() => setConfirmLogout(true)} />
        </View>
      </ScrollView>

      <ConfirmSheet
        visible={confirmLogout}
        title="Log out?"
        body={
          unsent
            ? `${unsent} update${unsent > 1 ? 's have' : ' has'} not reached dispatch yet. Logging out now loses ${unsent > 1 ? 'them' : 'it'}.`
            : 'You will need your password to log in again.'
        }
        confirmLabel="Log out"
        cancelLabel="Stay logged in"
        tone="alert"
        onConfirm={() => {
          setConfirmLogout(false);
          logout();
        }}
        onCancel={() => setConfirmLogout(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.display, fontSize: 52, color: colors.text, paddingHorizontal: space.xl, marginTop: space.lg },
  block: { marginHorizontal: space.lg, marginTop: space.md },
  h: { fontFamily: fonts.display, fontSize: 30, color: colors.text },
  p: { fontFamily: fonts.body, fontSize: 17, lineHeight: 24, color: colors.muted, marginTop: 4 },
  switchRow: { minHeight: TAP, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  switchLabel: { fontFamily: fonts.bodyBold, fontSize: 18, color: colors.text },
});
