import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import { useTranslation } from 'react-i18next';

import type { SupportedLanguage } from '@/shared/config/i18n';

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();

  function handleLanguageChange(language: SupportedLanguage | null) {
    if (!language) {
      return;
    }

    void i18n.changeLanguage(language);
  }

  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      value={i18n.resolvedLanguage}
      onChange={(_, language: SupportedLanguage | null) => handleLanguageChange(language)}
      aria-label={t('common.language')}
    >
      <ToggleButton value="uk" aria-label="Українська">
        UA
      </ToggleButton>

      <ToggleButton value="en" aria-label="English">
        EN
      </ToggleButton>
    </ToggleButtonGroup>
  );
}
