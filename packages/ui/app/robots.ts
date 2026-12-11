import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin/',
        '/auth/',
        '/profile/',
        '/requests/',
        '/worker/',
        '/favorites/',
        '/notifications/',
      ],
    },
    sitemap: 'https://mistripe.com/sitemap.xml',
  };
}
