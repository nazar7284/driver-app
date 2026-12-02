import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ACTION_LABEL, STATUS_LABEL, previousStatus } from '../domain/status';
import { clock, durationLabel, endsNextDay, shortDate, dayKey } from '../domain/time';
import type { ScreenProps } from '../navigation';
import { useStore } from '../state/store';
import { TAP, colors, fonts, space } from '../theme';
import { ConfirmSheet, Plate, PrimaryButton, SecondaryButton, SignPanel, StepBar } from '../ui/components';

const TYPE_LABEL = { shuttle: 'Employee shuttle', coach_transfer: 'Coach transfer' } as const;

export function AssignmentDetailScreen({ route, navigation }: ScreenProps<'Details'>) {
  const { state, advance, undo, acknowledge } = useStore();
  const insets = useSafeAreaInsets();
  const [confirm, setConfirm] = useState<'complete' | 'undo' | null>(null);

  const rec = state.records[route.params.id];
  if (!rec) {
    return (
      <View style={styles.missing}>
        <Text style={styles.missingTitle}>This job is no longer in your list</Text>
        <PrimaryButton label="Back to my jobs" onPress={() => navigation.goBack()} />
      </View>
    );
  }

  const a = rec.assignment;
  const done = rec.status === 'completed';
  const back = previousStatus(rec.status);
  const unsent = state.outbox.some((e) => e.assignmentId === a.id);
  const nextDay = endsNextDay(a.start.time, a.end.time);
  const phone = state.session?.dispatcher.phone;

  const onAction = () => (rec.status === 'in_progress' ? setConfirm('complete') : advance(a.id));

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingBottom: 220 }}>
        <View style={styles.bar}>
          <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Text style={styles.backText}>Back</Text>
          </Pressable>
          <Text style={styles.type}>{TYPE_LABEL[a.type]}</Text>
        </View>

        <Text style={styles.client}>{a.client}</Text>

        {rec.pendingChange && (
          <SignPanel tone="alert" style={styles.block}>
            <Text style={styles.changeTitle}>Dispatch changed this job</Text>
            {rec.pendingChange.changes.map((c) => (
              <View key={c.label} style={styles.changeRow}>
                <Text style={styles.changeLabel}>{c.label}</Text>
                <Text style={styles.changeFrom}>{c.from}</Text>
                <Text style={styles.changeTo}>{c.to}</Text>
              </View>
            ))}
          </SignPanel>
        )}

        <SignPanel style={styles.block}>
          <View style={styles.endRow}>
            <Text style={styles.bigTime}>{clock(a.start.time)}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.endKind}>Pickup</Text>
              <Text style={styles.endPlace}>{a.start.place}</Text>
            </View>
          </View>
          <View style={styles.connector}>
            <View style={styles.connectorLine} />
            <Text style={styles.duration}>{durationLabel(a.start.time, a.end.time)}</Text>
          </View>
          <View style={styles.endRow}>
            <Text style={styles.bigTime}>{clock(a.end.time)}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.endKind}>
                Drop-off{nextDay ? `, ${shortDate(dayKey(a.end.time))} (next day)` : ''}
              </Text>
              <Text style={styles.endPlace}>{a.end.place}</Text>
            </View>
          </View>
        </SignPanel>

        <View style={styles.block}>
          <StepBar status={rec.status} />
        </View>

        <SignPanel style={styles.block}>
          <View style={styles.factRow}>
            <Text style={styles.factLabel}>Bus</Text>
            <View style={{ alignItems: 'flex-end' }}>
              <Plate value={a.bus.plate} />
              <Text style={styles.factSub}>{a.bus.seats} seats</Text>
            </View>
          </View>
          <View style={styles.rule} />
          <View style={styles.factRow}>
            <Text style={styles.factLabel}>Passengers</Text>
            <Text style={styles.factValue}>
              {a.passengers} <Text style={styles.factSub}>of {a.bus.seats}</Text>
            </Text>
          </View>
        </SignPanel>

        {!!a.notes && (
          <SignPanel style={styles.block}>
            <Text style={styles.sectionTitle}>Note from dispatch</Text>
            <Text style={styles.note}>{a.notes}</Text>
          </SignPanel>
        )}

        <SignPanel style={styles.block}>
          <Text style={styles.sectionTitle}>Stops</Text>
          {a.itinerary.length === 0 ? (
            <Text style={styles.note}>No stops listed. Drive from pickup to drop-off.</Text>
          ) : (
            a.itinerary.map((s, i) => {
              const last = i === a.itinerary.length - 1;
              return (
                <View key={`${s.time}-${s.stop}`} style={styles.stopRow}>
                  <View style={styles.rail}>
                    <View style={[styles.dot, (i === 0 || last) && styles.dotEnd, last && { borderRadius: 3 }]} />
                    {!last && <View style={styles.railLine} />}
                  </View>
                  <Text style={styles.stopTime}>{s.time}</Text>
                  <Text style={styles.stopName}>{s.stop}</Text>
                </View>
              );
            })
          )}
        </SignPanel>

        <View style={[styles.block, { gap: space.sm }]}>
          <SecondaryButton
            label="Open pickup in maps"
            onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a.start.place)}`)}
          />
          {!!phone && <SecondaryButton label="Call dispatch" onPress={() => Linking.openURL(`tel:${phone.replace(/\s/g, '')}`)} />}
          {back && (
            <SecondaryButton
              label={`Tapped by mistake? Go back to ${STATUS_LABEL[back].toLowerCase()}`}
              onPress={() => setConfirm('undo')}
            />
          )}
        </View>
      </ScrollView>

      <View style={[styles.actionBar, { paddingBottom: insets.bottom + space.md }]}>
        {unsent && <Text style={styles.unsent}>Saved on this phone. Dispatch gets it when you have signal.</Text>}
        {rec.pendingChange ? (
          <PrimaryButton label="I have read the changes" tone="alert" onPress={() => acknowledge(a.id)} />
        ) : done ? (
          <PrimaryButton label={`✓ ${ACTION_LABEL.completed}`} tone="done" disabled />
        ) : (
          <PrimaryButton label={ACTION_LABEL[rec.status]} onPress={onAction} />
        )}
      </View>

      <ConfirmSheet
        visible={confirm === 'complete'}
        title="Complete this job?"
        body="Confirm that passengers are off the bus and the job is finished. Dispatch will be told."
        confirmLabel="Yes, complete it"
        onConfirm={() => {
          setConfirm(null);
          advance(a.id);
        }}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmSheet
        visible={confirm === 'undo'}
        title="Go back one step?"
        body={back ? `The status goes back to “${STATUS_LABEL[back]}” and dispatch is told.` : ''}
        confirmLabel="Go back one step"
        cancelLabel="Keep current step"
        tone="alert"
        onConfirm={() => {
          setConfirm(null);
          undo(a.id);
        }}
        onCancel={() => setConfirm(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  missing: { flex: 1, justifyContent: 'center', padding: space.xl, gap: space.lg },
  missingTitle: { fontFamily: fonts.display, fontSize: 36, color: colors.text },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg },
  backBtn: { minHeight: TAP, minWidth: TAP + 10, justifyContent: 'center', paddingRight: space.lg },
  backText: { fontFamily: fonts.bodyBold, fontSize: 18, color: colors.yellow },
  type: { fontFamily: fonts.bodyMed, fontSize: 16, color: colors.muted },
  client: { fontFamily: fonts.display, fontSize: 40, lineHeight: 44, color: colors.text, paddingHorizontal: space.xl, marginBottom: space.md },
  block: { marginHorizontal: space.lg, marginTop: space.md },
  endRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  bigTime: { fontFamily: fonts.display, fontSize: 56, lineHeight: 58, color: colors.text, minWidth: 128 },
  endKind: { fontFamily: fonts.bodyMed, fontSize: 15, color: colors.muted },
  endPlace: { fontFamily: fonts.bodyBold, fontSize: 19, color: colors.text, marginTop: 2 },
  connector: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingVertical: space.sm },
  connectorLine: { width: 128, height: 0, borderTopWidth: 2, borderStyle: 'dashed', borderColor: colors.muted },
  duration: { fontFamily: fonts.bodyMed, fontSize: 15, color: colors.muted },
  factRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: TAP },
  factLabel: { fontFamily: fonts.bodyMed, fontSize: 18, color: colors.muted },
  factValue: { fontFamily: fonts.display, fontSize: 40, color: colors.text },
  factSub: { fontFamily: fonts.bodyMed, fontSize: 16, color: colors.muted },
  rule: { height: 1, backgroundColor: colors.hairline, marginVertical: space.sm },
  sectionTitle: { fontFamily: fonts.display, fontSize: 28, color: colors.text, marginBottom: space.sm },
  note: { fontFamily: fonts.body, fontSize: 18, lineHeight: 25, color: colors.text },
  stopRow: { flexDirection: 'row', alignItems: 'stretch', minHeight: 56 },
  rail: { width: 26, alignItems: 'center' },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 3, borderColor: colors.text, backgroundColor: colors.panel, marginTop: 4 },
  dotEnd: { backgroundColor: colors.yellow, borderColor: colors.yellow },
  railLine: { flex: 1, width: 3, backgroundColor: colors.muted, marginTop: 2, marginBottom: -2 },
  stopTime: { fontFamily: fonts.display, fontSize: 26, color: colors.yellow, width: 72, marginLeft: space.sm, lineHeight: 26 },
  stopName: { flex: 1, fontFamily: fonts.bodyMed, fontSize: 18, color: colors.text, lineHeight: 24 },
  changeTitle: { fontFamily: fonts.display, fontSize: 30, color: colors.alert, marginBottom: space.sm },
  changeRow: { paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: colors.hairline },
  changeLabel: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.muted },
  changeFrom: { fontFamily: fonts.body, fontSize: 17, color: colors.muted, textDecorationLine: 'line-through' },
  changeTo: { fontFamily: fonts.bodyBold, fontSize: 19, color: colors.text },
  actionBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.bg,
    borderTopWidth: 1.5,
    borderTopColor: colors.keyline,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    gap: space.sm,
  },
  unsent: { fontFamily: fonts.bodyMed, fontSize: 14, color: colors.muted, textAlign: 'center' },
});
