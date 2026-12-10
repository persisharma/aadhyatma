import React from 'react';
import { useGitaLanguage } from '@/data/gita/language';
import { contentByLang } from '@/utils/localize';
import HomeBannerCard from '@/components/HomeBannerCard';
import FramedPainting from '@/components/FramedPainting';

/** A single lazy Home door; the full learning registry stays outside launch evaluation. */
export default function SanatanHomeCard(props: { onPress: () => void; onPressIn: () => void; onPressOut: () => void }) {
  const { lang } = useGitaLanguage();
  const title = contentByLang(lang, 'सनातन परिचय', 'Sanatan Parichay');
  const subtitle = contentByLang(lang, 'कभी सोचा है? चित्रों से जानें परम्पराओं का अर्थ।', 'Ever wondered? Discover the meaning behind traditions.', 'कधी विचार केला आहे? चित्रांतून जाणून घ्या परंपरांचा अर्थ.');
  const action = contentByLang(lang, 'कभी सोचा है? जानें', 'Explore traditions', 'कधी विचार केला? जाणून घ्या');
  return <HomeBannerCard {...props} testID="home-sanatan-card" title={title}
    action={action} accessibilityLabel={`${title}. ${subtitle}`}
    artwork={<FramedPainting fill source={require('@assets/sanatan-parichay/basics.webp')} testID="sanatan-home-artwork" />} />;
}
