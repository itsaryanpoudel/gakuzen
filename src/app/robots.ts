import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site-url'

/** /robots.txt: public pages may be read; private areas and the app's internals are skipped. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/admin', '/teacher', '/dashboard', '/settings', '/notifications', '/meetings', '/auth', '/api',
          '/r/', '/reset-password', '/suspended', '/not-ready', '/offline',
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  }
}
