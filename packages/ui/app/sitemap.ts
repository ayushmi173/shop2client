import { MetadataRoute } from 'next';

const baseUrl = 'https://mistripe.com';

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    '',
    '/how-it-works',
    '/become-a-pro',
    '/support',
    '/workers',
    '/auth',
  ].map(
    (route): MetadataRoute.Sitemap[number] => ({
      url: `${baseUrl}${route}`,
      lastModified: new Date().toISOString(),
      changeFrequency: 'weekly' as const,
      priority: route === '' ? 1 : 0.8,
    }),
  );

  return [...routes];
}
