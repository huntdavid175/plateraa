import type { Role } from '@brixx/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { connectionOf } from '../src/counter/NavBar';
import { appVersion, devicePlatform } from '../src/tablet/device-info';
import { usePersonColour } from '../src/tablet/person-colours';
import { forgetSettingsReturn, returnToSettings } from '../src/tablet/settings-return';
import { useEngineState, useLocalQuery, useTablet } from '../src/tablet/TabletProvider';
import { saveAppearance } from '../src/ui/appearance';
import { ChartIcon, CheckCircleIcon, CloseIcon, GearIcon } from '../src/ui/icons';
import { initialOf } from '../src/ui/people';
import {
  colors,
  font,
  getScheme,
  plural,
  radii,
  space,
  text,
  themedStyles,
  timeOf,
  type Scheme,
} from '../src/ui/theme';

export type SettingsSection = 'account' | 'staff' | 'sync' | 'appearance' | 'diagnostics';

const SECTIONS: readonly { value: SettingsSection; label: string }[] = [
  { value: 'account', label: 'Account' },
  { value: 'staff', label: 'Staff' },
  { value: 'sync', label: 'Sync' },
  { value: 'appearance', label: 'Appearance' },
  { value: 'diagnostics', label: 'Diagnostics' },
];

const ROLE_NAMES: Record<Role, string> = {
  OWNER: 'Owner',
  MANAGER: 'Manager',
  STAFF: 'Staff',
  RIDER: 'Rider',
};

const isSection = (value: unknown): value is SettingsSection =>
  SECTIONS.some((section) => section.value === value);

/**
 * Settings (16 Dec, user request, from a picture they shared): what the More button opens, a
 * screen of its own. The sections run down the left (the one open on a grey fill), with Today's
 * sales under Reports; the open section fills the right as titled lists of rows, each with its
 * action at the top right, as "New printer" sits beside Printers in the picture. The cross goes
 * back to the till.
 */
export default function Settings() {
  const router = useRouter();
  const params = useLocalSearchParams<{ section?: string }>();
  const [section, setSection] = useState<SettingsSection>(
    isSection(params.section) ? params.section : 'account',
  );
  const { engine, staff } = useTablet();
  const refused = useEngineState(engine)?.needsAttention ?? 0;
  const title = SECTIONS.find((option) => option.value === section)!.label;

  // Settings is open again: the counter needn't bring it back (see settings-return.ts).
  useEffect(() => forgetSettingsReturn(), []);

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.headerTile}>
          <GearIcon color={colors.ink} on={colors.track} />
        </View>
        <Text style={styles.headerSettings}>Settings</Text>
        <Text style={styles.headerSection} numberOfLines={1}>
          {title}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close settings"
          onPress={() => router.back()}
          style={({ pressed }) => [styles.headerTile, styles.close, pressed && styles.pressed]}
        >
          <CloseIcon color={colors.ink} />
        </Pressable>
      </View>

      <View style={styles.body}>
        <ScrollView style={styles.side} contentContainerStyle={styles.sideContent}>
          {SECTIONS.map((option) => {
            const on = option.value === section;
            const count = option.value === 'sync' ? refused : 0;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={
                  count ? `${option.label}, ${plural(count, 'change')} refused` : option.label
                }
                onPress={() => setSection(option.value)}
                style={({ pressed }) => [
                  styles.sideRow,
                  on && styles.sideRowOn,
                  pressed && !on && styles.pressed,
                ]}
              >
                <Text style={styles.sideLabel}>{option.label}</Text>
                {count > 0 && (
                  <View style={styles.sideCount}>
                    <Text style={styles.sideCountLabel}>{count > 9 ? '9+' : count}</Text>
                  </View>
                )}
              </Pressable>
            );
          })}

          <Text style={styles.sideHeading}>Reports</Text>
          {/* Anyone can ask; the server shows the figures only to people allowed to see sales. */}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/today')}
            style={({ pressed }) => [styles.sideRow, pressed && styles.pressed]}
          >
            <View style={styles.appTile}>
              <ChartIcon color={colors.onSolid} />
            </View>
            <Text style={styles.sideLabel}>Today's sales</Text>
          </Pressable>
        </ScrollView>

        <ScrollView style={styles.pane} contentContainerStyle={styles.paneContent}>
          {section === 'account' && <Account />}
          {section === 'staff' && (
            <Staff
              canAdd={staff?.capabilities.has('staff.manage') ?? false}
              onAdd={() => router.push('/add-staff')}
            />
          )}
          {section === 'sync' && <Sync onAttention={() => router.push('/attention')} />}
          {section === 'appearance' && <Appearance />}
          {section === 'diagnostics' && <Diagnostics onCheck={() => router.push('/diagnostics')} />}
        </ScrollView>
      </View>
    </View>
  );
}

function Account() {
  const { device, staff, lock } = useTablet();
  const colourOf = usePersonColour();
  return (
    <>
      <Section
        title="Signed in"
        action={{ label: 'Lock the tablet', onPress: lock }}
        columns={['Person', 'Role']}
      >
        {staff && (
          <Row
            icon={<Avatar name={staff.displayName} colour={colourOf(staff.id)} />}
            name={staff.displayName}
            value={ROLE_NAMES[staff.role]}
          />
        )}
      </Section>
      <Section title="This tablet" columns={['Business', 'Tablet']}>
        <Row
          icon={<Avatar name={device?.businessName ?? ''} />}
          name={device?.businessName ?? ''}
          value={device ? `Tablet ${device.deviceCode}` : ''}
        />
      </Section>
    </>
  );
}

function Staff({ canAdd, onAdd }: { canAdd: boolean; onAdd: () => void }) {
  const { staff } = useTablet();
  const colourOf = usePersonColour();
  // The team on this business, as the tablet has it; switched-off people are left out.
  const team =
    useLocalQuery<{ id: string; display_name: string; role: Role }>(
      'SELECT id, display_name, role FROM staff WHERE active = 1 ORDER BY display_name',
    ) ?? [];
  return (
    <Section
      title="Staff"
      action={canAdd ? { label: 'Add staff', onPress: onAdd } : undefined}
      columns={['Name', 'Role']}
      empty="Nobody on the team yet."
    >
      {team.map((person) => (
        <Row
          key={person.id}
          icon={<Avatar name={person.display_name} colour={colourOf(person.id)} />}
          name={person.id === staff?.id ? `${person.display_name} (you)` : person.display_name}
          value={ROLE_NAMES[person.role] ?? person.role}
        />
      ))}
    </Section>
  );
}

function Sync({ onAttention }: { onAttention: () => void }) {
  const { engine } = useTablet();
  const state = useEngineState(engine);
  const connection = connectionOf(state);
  const pending = state?.pending ?? 0;
  const refused = state?.needsAttention ?? 0;
  return (
    <Section
      title="Sync"
      action={{
        label: state?.syncing ? 'Syncing…' : 'Sync now',
        onPress: () => void engine?.syncNow(),
        disabled: !engine || state?.syncing === true,
      }}
      columns={['What', 'Status']}
    >
      <Row
        name="Connection"
        value={connection.word}
        valueColor={connection.ink}
        dot={connection.dot}
      />
      <Row
        name="Waiting to upload"
        value={pending ? plural(pending, 'change') : 'Nothing'}
        valueColor={pending ? colors.amberInk : colors.muted}
        dot={pending ? colors.amber : undefined}
      />
      <Row
        name="Last synced"
        value={state?.lastSyncedAt ? timeOf(state.lastSyncedAt) : 'Not yet'}
      />
      <Row
        name="Needs attention"
        value={refused ? `${plural(refused, 'change')} refused` : 'Nothing refused'}
        valueColor={refused ? colors.redInk : colors.muted}
        dot={refused ? colors.red : undefined}
        onPress={onAttention}
      />
    </Section>
  );
}

function Appearance() {
  const scheme = getScheme();
  const choose = (next: Scheme) => {
    if (next === scheme) return;
    // A new look draws every screen afresh, which closes this one; bring it back here.
    returnToSettings('appearance');
    saveAppearance(next);
  };
  return (
    <Section title="Appearance" columns={['Look', '']}>
      {(['light', 'dark'] as const).map((option) => (
        <Row
          key={option}
          name={option === 'light' ? 'Light' : 'Dark'}
          onPress={() => choose(option)}
          selected={option === scheme}
        />
      ))}
    </Section>
  );
}

function Diagnostics({ onCheck }: { onCheck: () => void }) {
  const { device } = useTablet();
  return (
    <Section
      title="Tablet check"
      action={{ label: 'Run tablet check', onPress: onCheck }}
      columns={['Detail', 'Value']}
    >
      <Row name="App version" value={appVersion() ?? 'Unknown'} />
      <Row name="System" value={devicePlatform()} />
      <Row name="Tablet name" value={device?.deviceName ?? ''} />
      <Row name="Tablet letter" value={device?.deviceCode ?? ''} />
    </Section>
  );
}

/** A titled list, with its action at the top right and its two columns named above it. */
function Section({
  title,
  action,
  columns,
  empty,
  children,
}: {
  title: string;
  action?: { label: string; onPress: () => void; disabled?: boolean };
  columns: [string, string];
  empty?: string;
  children: ReactNode;
}) {
  const rows = Array.isArray(children) ? children.flat().filter(Boolean) : [children];
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {action && (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: action.disabled }}
            disabled={action.disabled}
            onPress={action.onPress}
            style={({ pressed }) => [
              styles.action,
              pressed && styles.actionPressed,
              action.disabled && styles.actionDisabled,
            ]}
          >
            <Text style={styles.actionLabel}>{action.label}</Text>
          </Pressable>
        )}
      </View>
      <View style={styles.columns}>
        <Text style={styles.column}>{columns[0]}</Text>
        <Text style={styles.column}>{columns[1]}</Text>
      </View>
      <View style={styles.list}>
        {rows.length === 0 || !rows[0] ? (
          <Text style={styles.empty}>{empty ?? 'Nothing here yet.'}</Text>
        ) : (
          children
        )}
      </View>
    </View>
  );
}

function Row({
  icon,
  name,
  value,
  valueColor,
  dot,
  selected,
  onPress,
}: {
  icon?: ReactNode;
  name: string;
  value?: string;
  valueColor?: string;
  /** A status dot after the value, as in the picture's Online / Offline. */
  dot?: string;
  /** For a choice: a tick when chosen, an empty ring otherwise. */
  selected?: boolean;
  onPress?: () => void;
}) {
  const body = (
    <>
      {icon}
      <Text style={styles.rowName} numberOfLines={1}>
        {name}
      </Text>
      {value !== undefined && (
        <Text style={[styles.rowValue, valueColor ? { color: valueColor } : null]}>{value}</Text>
      )}
      {dot && <View style={[styles.dot, { backgroundColor: dot }]} />}
      {selected !== undefined &&
        (selected ? (
          <CheckCircleIcon color={colors.brand} on={colors.onBrand} size={26} />
        ) : (
          <View style={styles.ring} />
        ))}
      {onPress && selected === undefined && <Text style={styles.chevron}>›</Text>}
    </>
  );
  if (!onPress) return <View style={styles.row}>{body}</View>;
  return (
    <Pressable
      accessibilityRole={selected === undefined ? 'button' : 'radio'}
      accessibilityState={selected === undefined ? undefined : { checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      {body}
    </Pressable>
  );
}

/** A round initial: a person in their colour, or the business on a plain tile. */
function Avatar({ name, colour }: { name: string; colour?: { tint: string; ink: string } }) {
  return (
    <View style={[styles.avatar, { backgroundColor: colour?.tint ?? colors.raised }]}>
      <Text style={[styles.avatarLabel, { color: colour?.ink ?? colors.ink }]}>
        {initialOf(name)}
      </Text>
    </View>
  );
}

const styles = themedStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.canvas },
  pressed: { backgroundColor: colors.track },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md,
    paddingTop: space.md,
    paddingBottom: space.sm,
  },
  headerTile: {
    width: 56,
    height: 56,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.track,
  },
  close: { marginLeft: 'auto' },
  headerSettings: { fontFamily: font.medium, fontSize: text.total + 2, color: colors.muted },
  headerSection: {
    flexShrink: 1,
    marginLeft: space.md,
    fontFamily: font.medium,
    fontSize: text.total + 2,
    color: colors.ink,
  },

  body: { flex: 1, flexDirection: 'row' },
  side: { width: '24%', minWidth: 220, maxWidth: 320, flexGrow: 0 },
  sideContent: { padding: space.md, gap: space.xs },
  sideRow: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: space.md + 4,
    borderRadius: radii.xl,
  },
  sideRowOn: { backgroundColor: colors.track },
  sideLabel: { flex: 1, fontFamily: font.medium, fontSize: text.heading + 2, color: colors.ink },
  sideCount: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.redSolid,
  },
  sideCountLabel: { fontFamily: font.semibold, fontSize: 12, color: colors.onSolid },
  sideHeading: {
    marginTop: space.lg,
    marginBottom: space.xs,
    paddingHorizontal: 4,
    fontFamily: font.medium,
    fontSize: text.small + 1,
    color: colors.muted,
  },
  appTile: {
    width: 36,
    height: 36,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accept,
  },

  pane: { flex: 1 },
  paneContent: {
    paddingLeft: space.md,
    paddingRight: space.lg,
    paddingTop: space.md,
    paddingBottom: space.xl,
    gap: space.xl + space.md,
  },
  section: { gap: space.md },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  sectionTitle: { flex: 1, fontFamily: font.medium, fontSize: 32, color: colors.ink },
  action: {
    minHeight: 56,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.track,
  },
  actionPressed: { backgroundColor: colors.tilePressed },
  actionDisabled: { opacity: 0.5 },
  actionLabel: { fontFamily: font.medium, fontSize: text.heading, color: colors.ink },
  columns: { flexDirection: 'row', justifyContent: 'space-between' },
  column: { fontFamily: font.medium, fontSize: text.heading, color: colors.muted },
  list: {
    padding: space.sm,
    gap: space.xs,
    borderRadius: radii.xl,
    backgroundColor: colors.track,
  },
  empty: {
    padding: space.md,
    fontFamily: font.regular,
    fontSize: text.body,
    color: colors.muted,
  },
  row: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md + 4,
    borderRadius: radii.lg,
  },
  rowPressed: { backgroundColor: colors.tilePressed },
  rowName: { flex: 1, fontFamily: font.medium, fontSize: text.heading + 2, color: colors.ink },
  rowValue: { fontFamily: font.medium, fontSize: text.heading, color: colors.muted },
  dot: { width: 12, height: 12, borderRadius: 6 },
  chevron: { fontFamily: font.regular, fontSize: 30, lineHeight: 32, color: colors.muted },
  ring: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.disabled },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLabel: { fontFamily: font.semibold, fontSize: text.heading },
}));
