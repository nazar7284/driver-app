import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { groupByDay } from '../domain/schedule';
import { clock, dayHeading, endsNextDay, localDayKey, relativeStart } from '../domain/time';
import type { AssignmentRecord } from '../domain/types';
import type { ScreenProps } from '../navigation';
import { useStore } from '../state/store';
import { TAP, colors, fonts, space } from '../theme';
import { Plate, PrimaryButton, SignPanel, StatusPill, SyncChip } from '../ui/components';
import { useNow } from '../ui/useNow';

export function AssignmentsScreen({ navigation }: ScreenProps<'Assignments'>) {
  const { state, records, syncState, refresh } = useStore();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const [refreshing, setRefreshing] = useState(false);
  const today = localDayKey(now);

  const groups = useMemo(() => groupByDay(records, today), [records, today]);
  const sections = groups.map((g) => ({ ...g, data: g.items }));

  const todayItems = groups.find((g) => g.key === today)?.items ?? [];
  const todayLeft = todayItems.filter((r) => r.status !== 'completed').length;

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const header = (
    <View style={styles.header}>
      <View style={styles.topRow}>
        <SyncChip state={syncState} unsent={state.outbox.length} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Settings"
          onPress={() => navigation.navigate('Settings')}
          style={styles.gear}
        >
          <Text style={styles.gearText}>Menu</Text>
        </Pressable>
      </View>
      <Text style={styles.name}>{state.session?.driver.name}</Text>
      <Text style={styles.summary}>
        {todayItems.length === 0
          ? 'No jobs today'
          : todayLeft === 0
            ? 'All of today’s jobs are done'
            : `${todayLeft} of ${todayItems.length} jobs left today`}
      </Text>
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <SectionList
        sections={sections}
        keyExtractor={(r) => r.assignment.id}
        ListHeaderComponent={header}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingTop: insets.top + space.md, paddingBottom: insets.bottom + 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.yellow} />}
        renderSectionHeader={({ section }) => {
          const h = section.carriedOver
            ? { title: 'Unfinished from earlier', subtitle: 'Finish or report these first' }
            : dayHeading(section.key, today);
          return (
            <View style={styles.dayHead}>
              <Text style={[styles.dayTitle, section.carriedOver && { color: colors.alert }]}>{h.title}</Text>
              {!!h.subtitle && <Text style={styles.daySub}>{h.subtitle}</Text>}
            </View>
          );
        }}
        renderItem={({ item }) => (
          <JobCard record={item} now={now} onPress={() => navigation.navigate('Details', { id: item.assignment.id })} />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No jobs assigned</Text>
            <Text style={styles.emptyBody}>
              New jobs show up here as soon as dispatch sends them. Pull down to check now.
            </Text>
            <View style={{ marginTop: space.lg }}>
              <PrimaryButton label="Check for jobs" onPress={onRefresh} busy={refreshing} />
            </View>
          </View>
        }
      />
    </View>
  );
}

function JobCard({ record, now, onPress }: { record: AssignmentRecord; now: Date; onPress: () => void }) {
  const a = record.assignment;
  const done = record.status === 'completed';
  const soon = !done && record.status === 'not_started' ? relativeStart(a.start.time, now) : null;
  const next = endsNextDay(a.start.time, a.end.time);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${a.client}, starts ${clock(a.start.time)}, ${record.status.replace(/_/g, ' ')}`}
      onPress={onPress}
      style={({ pressed }) => [{ marginHorizontal: space.lg, marginBottom: space.md, opacity: done ? 0.62 : 1 }, pressed && { transform: [{ scale: 0.99 }] }]}
    >
      <SignPanel tone={record.pendingChange ? 'alert' : 'default'}>
        <View style={styles.cardRow}>
          <View style={styles.timeCol}>
            <Text style={styles.time} numberOfLines={1}>{clock(a.start.time)}</Text>
            <Text style={styles.endsAt}>
              to {clock(a.end.time)}
              {next ? ' +1 day' : ''}
            </Text>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.client} numberOfLines={2}>
              {a.client}
            </Text>
            <Text style={styles.place} numberOfLines={2}>
              {a.start.place}
            </Text>
            <Text style={styles.place} numberOfLines={2}>
              to {a.end.place}
            </Text>
          </View>
        </View>
        <View style={styles.metaRow}>
          <Plate value={a.bus.plate} size="sm" />
          <Text style={styles.pax}>{a.passengers} passengers</Text>
        </View>
        <View style={styles.badgeRow}>
          <StatusPill status={record.status} />
          {soon && <Text style={styles.soon}>{soon}</Text>}
        </View>
        {record.pendingChange && (
          <Text style={styles.changed}>Dispatch changed this job. Open it to read what is new.</Text>
        )}
      </SignPanel>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: space.xl, paddingBottom: space.md },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  gear: {
    minHeight: TAP - 8,
    minWidth: TAP + 10,
    paddingHorizontal: space.md,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gearText: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text },
  name: { fontFamily: fonts.display, fontSize: 52, lineHeight: 56, color: colors.text, marginTop: space.lg },
  summary: { fontFamily: fonts.bodyMed, fontSize: 19, color: colors.yellow, marginTop: 2 },
  dayHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: space.md,
    paddingHorizontal: space.xl,
    paddingTop: space.xl,
    paddingBottom: space.md,
  },
  dayTitle: { fontFamily: fonts.display, fontSize: 32, color: colors.text },
  daySub: { fontFamily: fonts.bodyMed, fontSize: 17, color: colors.muted },
  cardRow: { flexDirection: 'row', gap: space.lg },
  timeCol: { width: 134, flexShrink: 0 },
  time: { fontFamily: fonts.display, fontSize: 54, lineHeight: 56, color: colors.text },
  endsAt: { fontFamily: fonts.bodyMed, fontSize: 15, color: colors.muted, marginTop: 2 },
  client: { fontFamily: fonts.bodyBold, fontSize: 19, color: colors.text },
  place: { fontFamily: fonts.body, fontSize: 16, color: colors.muted },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.lg },
  pax: { fontFamily: fonts.bodyMed, fontSize: 16, color: colors.text },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.md },
  soon: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.yellow },
  changed: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.alert, marginTop: space.md },
  empty: { padding: space.xl, marginTop: space.xl },
  emptyTitle: { fontFamily: fonts.display, fontSize: 40, color: colors.text },
  emptyBody: { fontFamily: fonts.body, fontSize: 18, lineHeight: 25, color: colors.muted, marginTop: space.sm },
});
