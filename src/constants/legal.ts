import { Linking } from 'react-native';

/** Published pages on the Selorg web app. */
export const LEGAL_URLS = {
  privacy: 'https://www.selorg.com/legal/privacy',
  terms: 'https://www.selorg.com/legal/terms',
} as const;

export function openLegalPage(kind: keyof typeof LEGAL_URLS): Promise<void> {
  return Linking.openURL(LEGAL_URLS[kind]).catch(() => undefined);
}
