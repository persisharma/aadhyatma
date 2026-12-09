import { Image, StyleSheet, type ImageSourcePropType } from 'react-native';
import { PAINTED_ICON_DECODE } from './paintedIconDecode';

export default function LibraryThumbnail({ source, borderRadius }: {
  source: ImageSourcePropType;
  borderRadius?: number;
}) {
  return (
    <Image
      source={source}
      style={[styles.fill, { borderRadius }]}
      resizeMode="contain"
      accessible={false}
      {...PAINTED_ICON_DECODE}
    />
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
});
