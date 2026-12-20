import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const siteUrl = 'https://madggardens.ginkgosoft.es';
const siteName = 'Guerrilla Gardens Madrid';
const defaultDescription =
  'Mapa colaborativo de jardines de guerrilla, jardines urbanos y espacios verdes vecinales de Madrid. Descubre iniciativas cercanas y participa en su cuidado.';

type SeoPage = {
  description: string;
  index: boolean;
  path: string;
  title: string;
};

const publicPages: Record<string, Omit<SeoPage, 'index' | 'path'>> = {
  '/': {
    title: 'Mapa de jardines de guerrilla en Madrid | Guerrilla Gardens',
    description: defaultDescription,
  },
  '/que-es': {
    title: 'Jardinería de guerrilla en Madrid | Proyecto vecinal',
    description:
      'Conoce Guerrilla Gardens Madrid: un proyecto vecinal para localizar, compartir y cuidar jardines urbanos, alcorques y pequeños espacios verdes de barrio.',
  },
  '/aviso-legal': {
    title: 'Aviso legal | Guerrilla Gardens Madrid',
    description: 'Aviso legal de Guerrilla Gardens Madrid.',
  },
  '/privacidad': {
    title: 'Privacidad | Guerrilla Gardens Madrid',
    description: 'Política de privacidad de Guerrilla Gardens Madrid.',
  },
  '/cookies': {
    title: 'Cookies | Guerrilla Gardens Madrid',
    description: 'Información sobre cookies y almacenamiento de Guerrilla Gardens Madrid.',
  },
};

function getSeoPage(pathname: string): SeoPage {
  const publicPage = publicPages[pathname];

  if (publicPage) return { ...publicPage, index: true, path: pathname };

  const isAuthPage = pathname === '/acceso' || pathname === '/registro';
  const isAppPage =
    isAuthPage ||
    pathname === '/sugerencias' ||
    pathname === '/cuenta' ||
    pathname === '/gardens/new' ||
    pathname.startsWith('/gardens/') ||
    pathname.startsWith('/suggestions/') ||
    pathname === '/admin' ||
    pathname.startsWith('/admin/');

  return {
    title: isAuthPage
      ? `Acceso | ${siteName}`
      : isAppPage
        ? siteName
        : `Página no encontrada | ${siteName}`,
    description: isAppPage
      ? defaultDescription
      : 'La página solicitada no existe en Guerrilla Gardens Madrid.',
    index: false,
    path: pathname,
  };
}

export function Seo() {
  const { pathname } = useLocation();

  useEffect(() => {
    const page = getSeoPage(pathname);
    const canonicalUrl = `${siteUrl}${page.path === '/' ? '/' : page.path}`;

    function setMeta(
      selector: string,
      attribute: 'name' | 'property',
      key: string,
      content: string,
    ) {
      let element = document.head.querySelector<HTMLMetaElement>(selector);
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attribute, key);
        document.head.append(element);
      }
      element.content = content;
    }

    document.title = page.title;
    setMeta('meta[name="description"]', 'name', 'description', page.description);
    setMeta(
      'meta[name="robots"]',
      'name',
      'robots',
      page.index ? 'index, follow' : 'noindex, nofollow',
    );

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.append(canonical);
    }
    canonical.href = canonicalUrl;

    setMeta('meta[property="og:locale"]', 'property', 'og:locale', 'es_ES');
    setMeta('meta[property="og:type"]', 'property', 'og:type', 'website');
    setMeta('meta[property="og:site_name"]', 'property', 'og:site_name', siteName);
    setMeta('meta[property="og:title"]', 'property', 'og:title', page.title);
    setMeta('meta[property="og:description"]', 'property', 'og:description', page.description);
    setMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    setMeta('meta[property="og:image"]', 'property', 'og:image', `${siteUrl}/social-card.png`);
    setMeta(
      'meta[property="og:image:secure_url"]',
      'property',
      'og:image:secure_url',
      `${siteUrl}/social-card.png`,
    );
    setMeta('meta[property="og:image:type"]', 'property', 'og:image:type', 'image/png');
    setMeta('meta[property="og:image:width"]', 'property', 'og:image:width', '1200');
    setMeta('meta[property="og:image:height"]', 'property', 'og:image:height', '630');
    setMeta(
      'meta[property="og:image:alt"]',
      'property',
      'og:image:alt',
      'Guerrilla Gardens Madrid, mapa de jardines de guerrilla, urbanos y vecinales',
    );
    setMeta('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image');
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', page.title);
    setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', page.description);
    setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', `${siteUrl}/social-card.png`);
    setMeta(
      'meta[name="twitter:image:alt"]',
      'name',
      'twitter:image:alt',
      'Guerrilla Gardens Madrid, mapa de jardines de guerrilla, urbanos y vecinales',
    );
  }, [pathname]);

  return null;
}
