import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import kn from './kn.json';

const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('nn.lang') : null;

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, kn: { translation: kn } },
  lng: saved === 'kn' ? 'kn' : 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

const syncLang = (lng) => {
  document.documentElement.lang = lng;
  localStorage.setItem('nn.lang', lng);
};
syncLang(i18n.language);
i18n.on('languageChanged', syncLang);

export default i18n;
