/* Applies the saved theme before the page paints (no flash). */
try { var t = localStorage.getItem('olw:theme'); if (t === 'fawzeyaa') document.documentElement.setAttribute('data-theme', 'fawzeyaa'); } catch (e) {}
try { if (localStorage.getItem('olw:calm') === '1') document.documentElement.classList.add('calm'); } catch (e) {}
try { var p = localStorage.getItem('olw:palette'); if (p && p !== 'rose') document.documentElement.setAttribute('data-palette', p); } catch (e) {}
