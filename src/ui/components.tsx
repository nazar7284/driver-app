import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { STATUS_FLOW, STATUS_LABEL } from '../domain/status';
import type { AssignmentStatus } from '../domain/types';
import type { SyncState } from '../state/store';
import { TAP, colors, fonts, space } from '../theme';

/** A guide-sign panel: filled surface with a white keyline set inside the edge. */
export function SignPanel({
  children,
  style,
  tone = 'default',
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: 'default' | 'alert';
}) {
  return (
    <View style={[s.panel, tone === 'alert' && s.panelAlert, style]}>
      <View
        pointerEvents="none"
        style={[s.keyline, tone === 'alert' && { borderColor: colors.alert }]}
      />
      {children}
    </View>
  );
}

/** The plate, drawn like a plate. Easy to match against the bus in the yard. */
export function Plate({ value, size = 'md' }: { value: string; size?: 'sm' | 'md' }) {
  const big = size === 'md';
  return (
    <View style={[s.plate, !big && { height: 30 }]}>
      <View style={s.plateStrip} />
      <Text style={[s.plateText, !big && { fontSize: 18, paddingHorizontal: 8 }]}>{value}</Text>
    </View>
  );
}

export function StatusPill({ status }: { status: AssignmentStatus }) {
  const done = status === 'completed';
  const idle = status === 'not_started';
  return (
    <View
      style={[
        s.pill,
        idle && { borderColor: colors.muted },
        !idle && !done && { backgroundColor: colors.yellow, borderColor: colors.yellow },
        done && { borderColor: colors.done },
      ]}
    >
      <Text
        style={[
          s.pillText,
          idle && { color: colors.muted },
          !idle && !done && { color: colors.yellowInk },
          done && { color: colors.done },
        ]}
      >
        {done ? '✓ ' : ''}
        {STATUS_LABEL[status]}
      </Text>
    </View>
  );
}

/** Five segments, one per step. The current step is named under the bar. */
export function StepBar({ status }: { status: AssignmentStatus }) {
  const index = STATUS_FLOW.indexOf(status);
  return (
    <View accessible accessibilityLabel={`${STATUS_LABEL[status]}, step ${index + 1} of 5`}>
      <View style={s.stepRow}>
        {STATUS_FLOW.map((st, i) => (
          <View
            key={st}
            style={[
              s.seg,
              i <= index && { backgroundColor: status === 'completed' ? colors.done : colors.yellow },
              i === index && status !== 'completed' && s.segCurrent,
            ]}
          />
        ))}
      </View>
      <View style={s.stepLabels}>
        <Text style={s.stepNow}>{STATUS_LABEL[status]}</Text>
        <Text style={s.stepCount}>Step {index + 1} of 5</Text>
      </View>
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  tone = 'yellow',
  disabled,
  busy,
}: {
  label: string;
  onPress?: () => void;
  tone?: 'yellow' | 'alert' | 'done';
  disabled?: boolean;
  busy?: boolean;
}) {
  const bg = tone === 'alert' ? colors.alert : tone === 'done' ? 'transparent' : colors.yellow;
  const ink = tone === 'alert' ? colors.alertInk : tone === 'done' ? colors.done : colors.yellowInk;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        s.primary,
        { backgroundColor: bg },
        tone === 'done' && { borderWidth: 2, borderColor: colors.done },
        pressed && { transform: [{ scale: 0.98 }], opacity: 0.9 },
      ]}
    >
      {busy ? <ActivityIndicator color={ink} /> : <Text style={[s.primaryText, { color: ink }]}>{label}</Text>}
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  danger,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [s.secondary, pressed && { backgroundColor: colors.panelHi }]}
    >
      <Text style={[s.secondaryText, danger && { color: colors.alert }]}>{label}</Text>
    </Pressable>
  );
}

export function SyncChip({ state, unsent }: { state: SyncState; unsent: number }) {
  const label =
    state === 'offline'
      ? unsent
        ? `Offline, ${unsent} to send`
        : 'Offline'
      : state === 'syncing'
        ? 'Syncing'
        : unsent
          ? `${unsent} to send`
          : 'Up to date';
  const bad = state === 'offline';
  return (
    <View style={[s.chip, bad && { borderColor: colors.alert }]}>
      <View style={[s.chipDot, { backgroundColor: bad ? colors.alert : colors.done }]} />
      <Text style={s.chipText}>{label}</Text>
    </View>
  );
}

/** A confirm dialog that also works in the browser, where Alert.alert does nothing. */
export function ConfirmSheet({
  visible,
  title,
  body,
  confirmLabel,
  cancelLabel = 'Not yet',
  tone = 'yellow',
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'yellow' | 'alert';
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={s.scrim}>
        <SignPanel style={s.sheet}>
          <Text style={s.sheetTitle}>{title}</Text>
          <Text style={s.sheetBody}>{body}</Text>
          <View style={{ gap: space.sm, marginTop: space.lg }}>
            <PrimaryButton label={confirmLabel} tone={tone} onPress={onConfirm} />
            <SecondaryButton label={cancelLabel} onPress={onCancel} />
          </View>
        </SignPanel>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  panel: { backgroundColor: colors.panel, borderRadius: 20, padding: space.lg + 6 },
  panelAlert: { backgroundColor: '#4A2A22' },
  keyline: {
    position: 'absolute',
    top: 5,
    left: 5,
    right: 5,
    bottom: 5,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.keyline,
    opacity: 0.55,
  },
  plate: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    height: 40,
    backgroundColor: '#FFD83A',
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#1B1B1B',
    overflow: 'hidden',
  },
  plateStrip: { width: 10, alignSelf: 'stretch', backgroundColor: '#1F4FB5' },
  plateText: {
    fontFamily: fonts.display,
    fontSize: 26,
    letterSpacing: 1.5,
    color: '#1B1B1B',
    paddingHorizontal: 12,
  },
  pill: {
    alignSelf: 'flex-start',
    borderWidth: 1.5,
    borderColor: colors.done,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  pillText: { fontFamily: fonts.bodyBold, fontSize: 15 },
  stepRow: { flexDirection: 'row', gap: 6 },
  seg: { flex: 1, height: 12, borderRadius: 6, backgroundColor: colors.hairline },
  segCurrent: { borderWidth: 2, borderColor: colors.text },
  stepLabels: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: space.sm },
  stepNow: { fontFamily: fonts.display, fontSize: 28, color: colors.text },
  stepCount: { fontFamily: fonts.bodyMed, fontSize: 15, color: colors.muted },
  primary: {
    minHeight: 72,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.lg,
  },
  primaryText: { fontFamily: fonts.display, fontSize: 28, textAlign: 'center' },
  secondary: {
    minHeight: TAP,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.hairline,
    paddingHorizontal: space.lg,
  },
  secondaryText: { fontFamily: fonts.bodyBold, fontSize: 18, color: colors.text },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: colors.hairline,
    borderRadius: 999,
    paddingHorizontal: 12,
    height: 36,
  },
  chipDot: { width: 9, height: 9, borderRadius: 5 },
  chipText: { fontFamily: fonts.bodyMed, fontSize: 14, color: colors.text },
  scrim: { flex: 1, backgroundColor: 'rgba(3,22,17,0.78)', justifyContent: 'center', padding: space.xl },
  sheet: { backgroundColor: colors.bg },
  sheetTitle: { fontFamily: fonts.display, fontSize: 34, color: colors.text },
  sheetBody: { fontFamily: fonts.body, fontSize: 18, lineHeight: 25, color: colors.muted, marginTop: space.sm },
});
