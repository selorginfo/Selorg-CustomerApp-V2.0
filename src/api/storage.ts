/**
 * Sync-readable auth storage. Tokens are held in memory after `hydrate()` and
 * written to the platform Keychain/Keystore. A copy also stays in MMKV so a
 * keystore read failure after reboot does not look like a logout. Uninstall
 * wipes MMKV; the install marker then clears any Keychain item iOS kept.
 */
import { mmkvStorage } from '../lib/storage';

export type StorageKey = 'accessToken' | 'refreshToken' | 'userId' | 'userData';

const KEYS: StorageKey[] = ['accessToken', 'refreshToken', 'userId', 'userData'];
const TOKEN_KEYS = ['accessToken', 'refreshToken'] as const;
type TokenKey = (typeof TOKEN_KEYS)[number];

const SERVICES: Record<TokenKey, string> = {
  accessToken: 'selorg.accessToken',
  refreshToken: 'selorg.refreshToken',
};
/** Survives in MMKV for an upgrade, and is absent after uninstall. iOS Keychain is not. */
const INSTALL_MARKER = 'installMarker';

const memory: Record<TokenKey, string | null | undefined> = {
  accessToken: undefined,
  refreshToken: undefined,
};
/** Bumped on every token write so a slow Keychain read cannot replace a login that just finished. */
const epochs: Record<TokenKey, number> = { accessToken: 0, refreshToken: 0 };

type KeychainModule = {
  ACCESSIBLE?: { AFTER_FIRST_UNLOCK?: string };
  getGenericPassword: (options: { service: string }) => Promise<false | { password: string }>;
  setGenericPassword: (
    username: string,
    password: string,
    options: { service: string; accessible?: string },
  ) => Promise<unknown>;
  resetGenericPassword: (options: { service: string }) => Promise<unknown>;
};

function loadKeychain(): KeychainModule | null {
  try {
    return require('react-native-keychain') as KeychainModule;
  } catch {
    return null;
  }
}

function keychainOptions(service: string): { service: string; accessible?: string } {
  const accessible = loadKeychain()?.ACCESSIBLE?.AFTER_FIRST_UNLOCK;
  return accessible ? { service, accessible } : { service };
}

async function writeToken(key: TokenKey, value: string, epoch: number): Promise<void> {
  const keychain = loadKeychain();
  if (epochs[key] !== epoch) return;
  mmkvStorage.setItem(key, value);
  if (!keychain) return;
  try {
    await keychain.setGenericPassword('session', value, keychainOptions(SERVICES[key]));
    if (epochs[key] !== epoch || memory[key] !== value) {
      if (memory[key]) {
        await keychain.setGenericPassword('session', memory[key] as string, keychainOptions(SERVICES[key]));
      }
    }
  } catch {
    // MMKV already has the value. A keystore failure must not drop the session.
  }
}

async function readToken(key: TokenKey): Promise<string | null> {
  const legacy = mmkvStorage.getItem(key);
  const keychain = loadKeychain();
  if (!keychain) return legacy;
  try {
    const creds = await keychain.getGenericPassword({ service: SERVICES[key] });
    if (creds && creds.password) return creds.password;
  } catch {
    return legacy;
  }
  return legacy;
}

export const Storage = {
  /** Load session tokens from Keychain before the first authenticated read. */
  hydrate: async (): Promise<void> => {
    const seenEpochs = { ...epochs };
    const keychain = loadKeychain();
    const seenThisInstall = mmkvStorage.getItem(INSTALL_MARKER);
    if (!seenThisInstall) {
      mmkvStorage.setItem(INSTALL_MARKER, '1');
      const keptSession = KEYS.some(key => Boolean(mmkvStorage.getItem(key)));
      if (!keptSession && keychain) {
        await Promise.all(
          TOKEN_KEYS.map(key => keychain.resetGenericPassword({ service: SERVICES[key] }).catch(() => undefined)),
        );
        if (epochs.accessToken !== seenEpochs.accessToken || epochs.refreshToken !== seenEpochs.refreshToken) return;
        memory.accessToken = null;
        memory.refreshToken = null;
        return;
      }
    }
    const [accessToken, refreshToken] = await Promise.all([readToken('accessToken'), readToken('refreshToken')]);
    if (epochs.accessToken === seenEpochs.accessToken) memory.accessToken = accessToken;
    if (epochs.refreshToken === seenEpochs.refreshToken) memory.refreshToken = refreshToken;
  },

  getItem: (key: StorageKey): string | null => {
    if (key === 'accessToken' || key === 'refreshToken') {
      if (memory[key] !== undefined) return memory[key] ?? null;
      return mmkvStorage.getItem(key);
    }
    return mmkvStorage.getItem(key);
  },

  setItem: (key: StorageKey, value: string): void => {
    if (key === 'accessToken' || key === 'refreshToken') {
      epochs[key] += 1;
      memory[key] = value;
      writeToken(key, value, epochs[key]).catch(() => undefined);
      return;
    }
    mmkvStorage.setItem(key, value);
  },

  removeItem: (key: StorageKey): void => {
    if (key === 'accessToken' || key === 'refreshToken') {
      epochs[key] += 1;
      memory[key] = null;
      loadKeychain()?.resetGenericPassword({ service: SERVICES[key] }).catch(() => undefined);
    }
    mmkvStorage.removeItem(key);
  },

  /** Wipe every auth-related key — call on explicit logout or a revoked refresh session. */
  clearAuth: (): void => {
    TOKEN_KEYS.forEach(key => {
      epochs[key] += 1;
      memory[key] = null;
      loadKeychain()?.resetGenericPassword({ service: SERVICES[key] }).catch(() => undefined);
    });
    KEYS.forEach(key => mmkvStorage.removeItem(key));
  },
};
