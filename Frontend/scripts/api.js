'use strict';
/* ================= SERVER API ================= */
async function api(path, body) {
  const post = body !== undefined;
  let r;
  try { r = await fetch(path, { method: post ? 'POST' : 'GET', credentials: 'same-origin', headers: post ? { 'Content-Type': 'application/json' } : {}, body: post ? JSON.stringify(body) : undefined }); }
  catch (e) { throw Object.assign(new Error('Cannot reach the server. Please check your connection.'), { status: 0 }); }
  let j = {}; try { j = await r.json(); } catch (e) { /* no body */ }
  if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong.'), { status: r.status, data: j });
  return j;
}
