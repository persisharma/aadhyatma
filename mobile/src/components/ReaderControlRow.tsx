import React, { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import ReaderQuickSettingsButton from './ReaderQuickSettingsButton';

/** Keep a centred control group clear of both edge controls, including hit slop.
 * Start stacked until measured; reflow when locale, font size or width changes.
 * The one control layout for every reader (design.md §56.2): the row is measured,
 * so a longer label or a larger type scale moves the edge controls to their own
 * line instead of overlapping the centred group.
 */
export default function ReaderControlRow({ children, trailing, leading, quickSettings = false }: {
  children: React.ReactNode;
  trailing: React.ReactNode;
  /** Pinned to the left edge (auto-slide / स्वतः), mirroring `trailing`, so the
   * centred group stays centred. The app-wide top-left auto-slide slot. */
  leading?: React.ReactNode;
  /** Append the "Aa" reader-settings circle (text size, read-aloud voice) to the centred group. */
  quickSettings?: boolean;
}) {
  const [width, setWidth] = useState(0);
  const [group, setGroup] = useState(0);
  const [action, setAction] = useState(0);
  const [lead, setLead] = useState(0);
  const hasLeading = leading != null;
  const measure = (setter: (value: number) => void) => (event: LayoutChangeEvent) =>
    setter(Math.ceil(event.nativeEvent.layout.width));
  // 16pt edge inset + 24pt clearance for the two controls' touch extensions.
  // The group is centred, so the wider edge control decides for both sides. A leading
  // control that renders nothing (a japa pill on a non-stotram source) measures 0.
  const side = hasLeading ? Math.max(action, lead) : action;
  const inline = width > 0 && group > 0 && action > 0 && group / 2 + side + 40 <= width / 2;
  return <View testID="reader-control-row" onLayout={measure(setWidth)} style={styles.row}>
    {hasLeading && <View testID="reader-control-leading" onLayout={measure(setLead)}
      style={[styles.leading, inline ? styles.leadingInline : styles.leadingStacked]}>{leading}</View>}
    <View testID="reader-control-group" onLayout={measure(setGroup)} style={styles.group}>
      {children}
      {quickSettings && <ReaderQuickSettingsButton />}
    </View>
    <View testID="reader-control-trailing" onLayout={measure(setAction)}
      style={[styles.trailing, inline ? styles.inline : styles.stacked]}>
      {trailing}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  row: { paddingTop: 6, paddingBottom: 12, alignItems: 'center' },
  group: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18, flexShrink: 0 },
  leading: { position: 'absolute', left: 16, bottom: 12, justifyContent: 'center' },
  leadingInline: { top: 6 },
  // Stacked: shares the second line with the trailing control, never the group's line.
  leadingStacked: { minHeight: 44 },
  trailing: { alignSelf: 'flex-end', marginRight: 16 },
  inline: { position: 'absolute', right: 0, top: 6, bottom: 12, justifyContent: 'center' },
  stacked: { marginTop: 24, minHeight: 44, justifyContent: 'center' },
});
