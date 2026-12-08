// Full web address of the site (for share pictures, the sitemap and search
// engines). Vercel provides the production address (gakuzen.com).
export const SITE_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : 'https://gakuzen.vercel.app'
