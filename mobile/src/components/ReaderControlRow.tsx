import React, { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';

/** Keep a centred control group clear of both side controls, including hit slop.
 * Start stacked until measured; reflow when locale, font size or width changes.
 */
export default function ReaderControlRow({ children, trailing, leading }: {
  children: React.ReactNode;
  trailing: React.ReactNode;
  /** Pinned to the left edge (auto-slide / स्वतः), mirroring `trailing`, so the
   * centred group stays centred. The app-wide top-left auto-slide slot. */
  leading?: React.ReactNode;
}) {
  const [width, setWidth] = useState(0);
  const [group, setGroup] = useState(0);
  const [action, setAction] = useState(0);
  const [start, setStart] = useState({ width: 0, height: 0 });
  const measureLeading = ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    const width = Math.ceil(layout.width);
    const height = Math.ceil(layout.height);
    setStart(last => last.width === width && last.height === height ? last : { width, height });
  };
  const measure = (setter: (value: number) => void) => (event: LayoutChangeEvent) =>
    setter(Math.ceil(event.nativeEvent.layout.width));
  // 16pt edge inset + 24pt clearance for the two controls' touch extensions.
  const sideWidth = leading == null ? action : Math.max(action, start.width);
  const inline = width > 0 && group > 0 && action > 0 && (leading == null || start.width > 0)
    && group / 2 + sideWidth + 40 <= width / 2;
  return <View testID="reader-control-row" onLayout={measure(setWidth)} style={styles.row}>
    {leading != null && <View testID="reader-control-leading" style={[styles.leading, inline && styles.leadingInline]}>
      <View testID="reader-control-leading-size" onLayout={measureLeading}>{leading}</View>
    </View>}
    <View testID="reader-control-group" onLayout={measure(setGroup)} style={styles.group}>
      {children}
    </View>
    <View testID="reader-control-trailing" onLayout={measure(setAction)}
      style={[styles.trailing, inline ? styles.inline : styles.stacked,
        !inline && leading != null && { minHeight: start.height }]}>
      {trailing}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  row: { paddingTop: 6, paddingBottom: 12, alignItems: 'center' },
  group: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18, flexShrink: 0 },
  leading: { position: 'absolute', left: 16, bottom: 12, justifyContent: 'center' },
  leadingInline: { top: 6 },
  trailing: { alignSelf: 'flex-end', marginRight: 16, justifyContent: 'center' },
  inline: { position: 'absolute', right: 0, top: 6, bottom: 12, justifyContent: 'center' },
  stacked: { marginTop: 24 },
});
