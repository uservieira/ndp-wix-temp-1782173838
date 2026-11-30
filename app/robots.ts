import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

// AI answer engines and search crawlers: allowed so newdesignpro.com can be cited.
const SEARCH_AND_ANSWER_BOTS = [
  'OAI-SearchBot',
  'ChatGPT-User',
  'PerplexityBot',
  'Perplexity-User',
  'Claude-SearchBot',
  'Claude-User',
  'Googlebot',
  'Bingbot',
  'Applebot',
];

// Model-training crawlers: owner decision. Default is allow; move a bot to a
// disallow rule here if Daniel decides to opt out of training.
const TRAINING_BOTS = ['GPTBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended', 'CCBot'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: SEARCH_AND_ANSWER_BOTS, allow: '/', disallow: '/api/' },
      { userAgent: TRAINING_BOTS, allow: '/', disallow: '/api/' },
      { userAgent: '*', allow: '/', disallow: '/api/' },
    ],
    sitemap: [`${SITE_URL}/sitemap.xml`, `${SITE_URL}/image-sitemap.xml`],
  };
}
