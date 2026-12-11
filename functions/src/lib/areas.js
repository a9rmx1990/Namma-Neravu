/** Seed areas (DATA_MODEL §3.8) with centroids — also the geocoding fallback (AGENTS R5). */
export const AREAS = {
  jayanagar: { name: { en: 'Jayanagar', kn: 'ಜಯನಗರ' }, lat: 12.925, lng: 77.5938, neighbours: ['basavanagudi', 'jp_nagar', 'btm_layout'] },
  basavanagudi: { name: { en: 'Basavanagudi', kn: 'ಬಸವನಗುಡಿ' }, lat: 12.9422, lng: 77.5737, neighbours: ['jayanagar'] },
  jp_nagar: { name: { en: 'JP Nagar', kn: 'ಜೆಪಿ ನಗರ' }, lat: 12.9063, lng: 77.5857, neighbours: ['jayanagar', 'btm_layout'] },
  koramangala: { name: { en: 'Koramangala', kn: 'ಕೋರಮಂಗಲ' }, lat: 12.9352, lng: 77.6245, neighbours: ['hsr_layout', 'btm_layout', 'indiranagar'] },
  hsr_layout: { name: { en: 'HSR Layout', kn: 'ಎಚ್‌ಎಸ್‌ಆರ್ ಲೇಔಟ್' }, lat: 12.9116, lng: 77.6474, neighbours: ['koramangala', 'btm_layout'] },
  btm_layout: { name: { en: 'BTM Layout', kn: 'ಬಿಟಿಎಂ ಲೇಔಟ್' }, lat: 12.9166, lng: 77.6101, neighbours: ['jayanagar', 'jp_nagar', 'koramangala', 'hsr_layout'] },
  indiranagar: { name: { en: 'Indiranagar', kn: 'ಇಂದಿರಾನಗರ' }, lat: 12.9784, lng: 77.6408, neighbours: ['koramangala'] },
  whitefield: { name: { en: 'Whitefield', kn: 'ವೈಟ್‌ಫೀಲ್ಡ್' }, lat: 12.9698, lng: 77.75, neighbours: [] },
  malleshwaram: { name: { en: 'Malleshwaram', kn: 'ಮಲ್ಲೇಶ್ವರಂ' }, lat: 13.0035, lng: 77.5709, neighbours: ['rajajinagar'] },
  rajajinagar: { name: { en: 'Rajajinagar', kn: 'ರಾಜಾಜಿನಗರ' }, lat: 12.9915, lng: 77.5554, neighbours: ['malleshwaram'] },
  yelahanka: { name: { en: 'Yelahanka', kn: 'ಯಲಹಂಕ' }, lat: 13.1007, lng: 77.5963, neighbours: [] },
  kengeri: { name: { en: 'Kengeri', kn: 'ಕೆಂಗೇರಿ' }, lat: 12.9077, lng: 77.4851, neighbours: [] },
};
