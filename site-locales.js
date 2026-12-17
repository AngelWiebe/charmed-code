export const locales = {
  en: {
    path: '',
    socialLocale: 'en_CA',
    title: 'Charmed Code | Web Design and Development in Alberta',
    description: 'Charmed Code designs and builds custom websites, web and mobile apps, and Shopify integrations in Alberta. Explore our projects and get in touch.',
    imageAlt: 'A moonlit desk with a laptop, looking out on a castle across the water.',
  },
  'fr-CA': {
    path: 'fr/',
    socialLocale: 'fr_CA',
    title: 'Charmed Code | Conception et développement Web en Alberta',
    description: 'Charmed Code, studio de conception Web en Alberta, crée des sites sur mesure, des applications Web et mobiles et des intégrations Shopify. Découvrez nos projets.',
    imageAlt: 'Un bureau au clair de lune avec un ordinateur portable et une vue sur un château de l’autre côté de l’eau.',
  },
}

export function languagePath(base, locale) {
  return base + locales[locale].path
}

export function languageAt(base, pathname) {
  const frenchPath = languagePath(base, 'fr-CA')
  return pathname === frenchPath || pathname === frenchPath.slice(0, -1) ? 'fr-CA' : 'en'
}
