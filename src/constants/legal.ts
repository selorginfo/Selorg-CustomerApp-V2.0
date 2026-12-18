import { Alert, Linking } from 'react-native';
import { WEB_APP_URL as ENV_WEB_APP_URL_DOT } from '@env';

/** Published Selorg webapp origin used by all apps for legal pages. */
export const PROD_WEB_APP_URL = 'https://www.selorg.com';

/** Route paths on the Selorg webapp (single source of truth). */
export const LEGAL_PATHS = {
  terms: '/terms-and-conditions',
  privacy: '/privacy-policy',
} as const;

export type LegalKind = keyof typeof LEGAL_PATHS;

function trimBase(value?: string | null): string {
  const v = typeof value === 'string' ? value.trim() : '';
  return v.replace(/\/+$/, '');
}

/**
 * Webapp base for legal pages.
 * - Production / release: always https://www.selorg.com
 * - Local / development: optional WEB_APP_URL (e.g. http://10.0.2.2:3000);
 *   falls back to production so legal pages still open without a local web server.
 */
export function getWebAppBaseUrl(): string {
  const isProdBuild = typeof __DEV__ === 'undefined' ? true : !__DEV__;
  if (isProdBuild) {
    return PROD_WEB_APP_URL;
  }
  const fromEnv = trimBase(ENV_WEB_APP_URL_DOT as string | undefined);
  if (fromEnv) {
    return fromEnv;
  }
  return PROD_WEB_APP_URL;
}

export function getLegalUrls(): Record<LegalKind, string> {
  const base = getWebAppBaseUrl();
  return {
    terms: `${base}${LEGAL_PATHS.terms}`,
    privacy: `${base}${LEGAL_PATHS.privacy}`,
  };
}

/** @deprecated Prefer getLegalUrls(); kept for existing imports. */
export const LEGAL_URLS = {
  get privacy() {
    return getLegalUrls().privacy;
  },
  get terms() {
    return getLegalUrls().terms;
  },
} as const;

export async function openLegalPage(kind: LegalKind): Promise<void> {
  const url = getLegalUrls()[kind];
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert(
      'Unable to open page',
      'Please check your internet connection and try again.',
    );
  }
}
