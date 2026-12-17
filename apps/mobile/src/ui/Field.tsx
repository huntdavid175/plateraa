import { useState, type ReactNode } from 'react';
import { Text, TextInput, View, type TextInputProps } from 'react-native';
import { colors, font, radii, space, text, themedStyles } from './theme';

/** A small uppercase label, with a brand-coloured star when the field is required. */
export function Label({
  text: label,
  required = false,
  optional = false,
}: {
  text: string;
  required?: boolean;
  optional?: boolean;
}) {
  return (
    <Text style={styles.label}>
      {label.toUpperCase()}
      {required && <Text style={styles.required}> *</Text>}
      {optional && <Text style={styles.optional}> (optional)</Text>}
    </Text>
  );
}

/**
 * A labelled text box. `icon` puts a mark at its start (a phone, a pin): it sits at the first
 * line of a box that takes several, so it stays beside what's typed.
 */
export function Field({
  label,
  required,
  optional,
  mono = false,
  icon,
  ...input
}: {
  label: string;
  required?: boolean;
  optional?: boolean;
  mono?: boolean;
  icon?: ReactNode;
} & TextInputProps) {
  const [focused, setFocused] = useState(false);
  const box = (
    <TextInput
      placeholderTextColor={colors.faint}
      {...input}
      onFocus={(event) => {
        setFocused(true);
        input.onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        input.onBlur?.(event);
      }}
      style={
        icon
          ? [styles.inner, mono && styles.mono, input.style]
          : [styles.input, mono && styles.mono, focused && styles.focused, input.style]
      }
    />
  );
  return (
    <View style={styles.field}>
      <Label text={label} required={required} optional={optional} />
      {icon ? (
        <View
          style={[styles.framed, input.multiline && styles.framedTall, focused && styles.focused]}
        >
          <View style={[styles.icon, input.multiline && styles.iconTop]}>{icon}</View>
          {box}
        </View>
      ) : (
        box
      )}
    </View>
  );
}

/** A Ghanaian number: "+233" is shown, so "24 123 4567" and "024 123 4567" both work. */
export function PhoneField({
  label,
  value,
  onChangeText,
  required,
  optional,
  icon,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  required?: boolean;
  optional?: boolean;
  icon?: ReactNode;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Label text={label} required={required} optional={optional} />
      <View style={[styles.phone, focused && styles.focused]}>
        {icon && <View style={styles.icon}>{icon}</View>}
        <Text style={[styles.prefix, icon ? styles.prefixAfterIcon : null]}>+233</Text>
        <View style={styles.divider} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          keyboardType="phone-pad"
          placeholder="024 000 0000"
          placeholderTextColor={colors.faint}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.phoneInput}
        />
      </View>
    </View>
  );
}

/** Keeps only digits, for PIN boxes. */
export const digitsOnly = (value: string) => value.replace(/\D/g, '');

const styles = themedStyles(() => ({
  field: { gap: 6 },
  label: {
    fontFamily: font.medium,
    fontSize: text.label,
    letterSpacing: 0.3,
    color: colors.muted,
  },
  required: { color: colors.brand, fontFamily: font.semibold },
  optional: { color: colors.faint, fontFamily: font.regular, letterSpacing: 0 },
  input: {
    minHeight: 48,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.field,
    paddingHorizontal: 14,
    fontFamily: font.regular,
    fontSize: text.body,
    color: colors.ink,
  },
  mono: { fontFamily: font.mono },
  framed: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.field,
  },
  framedTall: { alignItems: 'flex-start' },
  icon: { paddingLeft: 14, paddingRight: 2 },
  // A box of several lines keeps its mark level with the first line.
  iconTop: { paddingTop: 13 },
  inner: {
    flex: 1,
    minHeight: 45,
    paddingHorizontal: 10,
    fontFamily: font.regular,
    fontSize: text.body,
    color: colors.ink,
  },
  focused: { borderColor: colors.brand },
  phone: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.field,
  },
  prefix: {
    paddingLeft: 14,
    paddingRight: space.sm,
    fontFamily: font.medium,
    fontSize: text.small,
    color: colors.muted,
  },
  prefixAfterIcon: { paddingLeft: 8 },
  divider: { width: 1, height: 20, backgroundColor: colors.line },
  phoneInput: {
    flex: 1,
    minHeight: 46,
    paddingHorizontal: space.sm + 4,
    fontFamily: font.mono,
    fontSize: text.body,
    color: colors.ink,
  },
}));
