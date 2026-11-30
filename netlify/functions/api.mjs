/* Netlify Function: the whole /api for Our Little World (replaces Backend/server.js online).
   All saved things (accounts, patterns, notes, ideas, letters, photo captions, uploaded photos) live in Netlify Blobs.
   Blobs works by itself inside a function. If it ever says "environment has not been configured",
   add NETLIFY_SITE_ID and NETLIFY_AUTH_TOKEN in Netlify > Site configuration > Environment variables (see DEPLOY-NETLIFY.md). */
import { getStore } from '@netlify/blobs';
import { createHandler } from './lib/app.mjs';

function openStore(name) {
  const siteID = process.env.NETLIFY_SITE_ID || process.env.SITE_ID;
  const token = process.env.NETLIFY_AUTH_TOKEN || process.env.NETLIFY_TOKEN;
  const creds = siteID && token ? { siteID, token } : {};
  return getStore({ name, consistency: 'strong', ...creds });
}

const handler = createHandler(openStore);

export default async (req, context) => handler(req, context);

export const config = { path: ['/api/*', '/media/uploads/*'] };
