'use strict';
/* Quick check that the server answers:  node Backend/debug/js/ping.js */
fetch('http://localhost:' + (process.env.PORT || 3013) + '/api/health')
  .then(r => r.json()).then(j => console.log('Server says:', j))
  .catch(e => { console.error('Server is not running on that port:', e.message); process.exit(1); });
