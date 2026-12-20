import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';

import { DEFAULT_LANGUAGE, LANGUAGE_STORAGE_KEY, i18n, i18nReady } from '@/shared/config/i18n';

beforeEach(async () => {
  await i18nReady;
  await i18n.changeLanguage(DEFAULT_LANGUAGE);
});

afterEach(() => {
  cleanup();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
});
