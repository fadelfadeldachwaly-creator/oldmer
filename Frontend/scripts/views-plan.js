'use strict';
/* ----- Date Idea: both of you pick privately; the matches show once you have both picked ----- */
let planSel = null;   // { where:Set, when:Set, what:Set, food:Set, note }
async function renderPlan() {
  const v = $('#v-plan .mount'); if (!v) return;
  const cfg = C.dateIdeas || { groups: [] };
  if (!ME) { v.replaceChildren(h('div', { class: 'empty' }, h('p', { text: 'Log in to plan a date.' }))); return; }
  let data;
  try { data = await api('/api/ideas'); } catch (e) { v.replaceChildren(h('div', { class: 'empty' }, h('p', { text: e.status === 0 ? 'Date ideas need an internet connection.' : e.message }))); return; }
  const other = data.other ? data.other.name : 'your love';
  $('#planLede').textContent = cfg.intro || '';
  const mine = data.mine || {};
  const theirs = data.theirs || null;
  if (theirs) { local.set('ideasSeen', String(theirs.at)); markIdeasSeen(); }
  if (!planSel) planSel = {};
  cfg.groups.forEach(g => { planSel[g.id] = new Set(mine[g.id] || []); });
  planSel.note = mine.note || '';

  const groupBox = g => {
    const row = h('div', { class: 'chips plan-chips', role: 'group', 'aria-label': g.title });
    const draw = () => {
      const opts = [...g.options, ...[...planSel[g.id]].filter(x => !g.options.some(o => o.toLowerCase() === x.toLowerCase()))];
      row.replaceChildren(...opts.map(o => {
        const on = [...planSel[g.id]].some(x => x.toLowerCase() === o.toLowerCase());
        return h('button', { class: 'chip', type: 'button', 'aria-pressed': String(on), onclick: () => {
          const hit = [...planSel[g.id]].find(x => x.toLowerCase() === o.toLowerCase());
          hit ? planSel[g.id].delete(hit) : planSel[g.id].add(o); draw();
        } }, o);
      }));
    };
    draw();
    const inp = h('input', { type: 'text', maxlength: '40', placeholder: 'Add your own…', 'aria-label': 'Add your own option for ' + g.title });
    const add = () => { const t = inp.value.trim(); if (!t) return; planSel[g.id].add(t); inp.value = ''; draw(); };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    const dice = h('button', { class: 'btn ghost small', type: 'button', onclick: () => { const o = g.options[Math.floor(Math.random() * g.options.length)]; planSel[g.id].add(o); draw(); toast('🎲 ' + o); } }, '🎲 Surprise me');
    return h('section', { class: 'plan-group reveal' }, h('h2', { class: 'section-t' }, h('span', { class: 'pg-ico', 'aria-hidden': 'true', text: g.icon || '' }), g.title, dice), row, h('div', { class: 'plan-add' }, inp, h('button', { class: 'btn ghost small', type: 'button', onclick: add }, 'Add')));
  };
  const note = h('textarea', { rows: '2', maxlength: '300', placeholder: 'Anything else? (optional)', 'aria-label': 'Anything else' }); note.value = planSel.note;
  note.addEventListener('input', () => { planSel.note = note.value; });
  const save = h('button', { class: 'btn', type: 'button' }, icon('heart'), mine.at ? 'Update my picks' : 'Save my picks');
  save.addEventListener('click', async () => {
    save.disabled = true;
    const body = { note: planSel.note }; cfg.groups.forEach(g => { body[g.id] = [...planSel[g.id]]; });
    try { await api('/api/ideas', body); toast('Saved ♡'); renderPlan(); } catch (e) { toast(e.message); save.disabled = false; }
  });
  const reset = mine.at ? h('button', { class: 'btn ghost small', type: 'button', onclick: async () => { try { await api('/api/ideas', { clear: true }); toast('Cleared'); renderPlan(); } catch (e) { toast(e.message); } } }, 'Start over') : null;

  /* result */
  let result;
  const chipsOf = (arr, cls) => arr.map(x => h('span', { class: 'pill ' + (cls || ''), text: x }));
  if (!mine.at) result = h('p', { class: 'plan-wait', text: `Pick your choices above and save them. ${data.otherSubmitted ? other + ' has already picked ♡' : ''}` });
  else if (!data.otherSubmitted) result = h('p', { class: 'plan-wait', text: `Saved. Waiting for ${other} to pick, then you will see what you both chose ♡` });
  else {
    const blocks = cfg.groups.map(g => {
      const both = data.matches[g.id] || [];
      const only1 = (mine[g.id] || []).filter(x => !both.some(b => b.toLowerCase() === x.toLowerCase()));
      const only2 = (data.theirs[g.id] || []).filter(x => !both.some(b => b.toLowerCase() === x.toLowerCase()));
      if (!both.length && !only1.length && !only2.length) return null;
      return h('div', { class: 'plan-res' }, h('h3', { text: g.title }),
        both.length ? h('div', { class: 'pills' }, chipsOf(both)) : h('p', { class: 'hand-note', text: 'No match here yet' }),
        only1.length ? h('p', { class: 'plan-only' }, h('b', { text: 'Only you: ' }), only1.join(', ')) : null,
        only2.length ? h('p', { class: 'plan-only' }, h('b', { text: `Only ${other}: ` }), only2.join(', ')) : null);
    }).filter(Boolean);
    const theirNote = data.theirs.note ? h('p', { class: 'note-card', text: `${other}: ${data.theirs.note}` }) : null;
    const pick = id => (data.matches[id] || [])[0];
    const planBits = ['vibe', 'where', 'when', 'what', 'food'].map(pick).filter(Boolean);
    const planCard = planBits.length ? h('div', { class: 'plan-card' }, h('p', { class: 'eyebrow', text: 'Your date' }), h('p', { class: 'plan-line', text: planBits.join('  ·  ') }),
      (data.matches.extras || []).length ? h('p', { class: 'plan-extra', text: 'Plus: ' + data.matches.extras.join(', ') }) : null) : null;
    result = h('div', {}, planCard, h('h2', { class: 'section-t', text: 'What you both chose ♡' }), h('div', { class: 'plan-results' }, blocks), theirNote);
  }
  /* "Jolene chose a date idea" notice */
  let banner = null;
  if (theirs) {
    const lines = cfg.groups.map(g => (theirs[g.id] || []).length ? h('p', { class: 'plan-only' }, h('b', { text: g.title + ' ' }), theirs[g.id].join(', ')) : null).filter(Boolean);
    const box = h('div', { class: 'plan-theirs', hidden: true }, ...lines, theirs.note ? h('p', { class: 'note-card', text: `${other}: ${theirs.note}` }) : null);
    const view = h('button', { class: 'btn small', type: 'button', onclick: () => { box.hidden = !box.hidden; view.textContent = box.hidden ? `View ${other}'s picks` : 'Hide'; } }, `View ${other}'s picks`);
    const edit = h('button', { class: 'btn ghost small', type: 'button', onclick: () => $('.plan-group').scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth' }) }, mine.at ? 'Edit mine' : 'Pick mine');
    banner = h('section', { class: 'plan-banner reveal', role: 'status' }, h('p', { class: 'eyebrow', text: 'New' }),
      h('b', { text: `${other} chose a date idea ♡` }), h('p', { class: 'sec-sub', text: mine.at ? `You can look at ${other}'s picks, or change yours.` : `You can look at ${other}'s picks, or choose yours.` }), h('div', { class: 'row' }, view, edit), box);
  }
  v.replaceChildren(banner, ...cfg.groups.map(groupBox), h('section', { class: 'plan-group' }, h('h2', { class: 'section-t', text: 'A little note' }), note),
    h('div', { class: 'row plan-actions' }, save, reset), h('section', { class: 'plan-out' }, result));
  observeReveals && observeReveals(v);
}

/* a dot on the menu + a Home card when the other person chose a date idea you have not looked at yet */
async function checkIdeas() {
  if (!ME) return;
  try {
    const d = await api('/api/ideas');
    const fresh = d.theirs && d.theirs.at > (+local.get('ideasSeen') || 0);
    $$('[data-nav="plan"]').forEach(a => a.classList.toggle('has-dot', !!fresh));
    const card = $('#ideaNotice'); if (card) { card.hidden = !fresh; $('b', card).textContent = fresh ? `${d.other.name} chose a date idea ♡` : ''; }
    if (fresh && !window.__ideasToast) { window.__ideasToast = true; toast(`${d.other.name} chose a date idea ♡`); }
  } catch (e) { /* offline: fine */ }
}
function markIdeasSeen() { $$('[data-nav="plan"]').forEach(a => a.classList.remove('has-dot')); const c = $('#ideaNotice'); if (c) c.hidden = true; }
