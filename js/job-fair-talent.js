/* PXS Job Fair · Pax Silica Global Talent section (job-fair.html).
 * - Allocation is a fixed proportional split of the total: the same for every visitor.
 * - Apply hands off to the Job Fair's member-only form via window.PXSJobFair.
 * - No backend settings, no browser storage, no inline script (CSP-safe). */
(() => {
  'use strict';

  const GRAND_TOTAL_JOBS = 809161;
  const ROLE_WEIGHTS = [1.1, 1.0, 0.95, 0.9, 1.05];
  const ROLE_CATEGORIES = [
        "AI Development & Data Roles",
        "Semiconductor Engineering",
        "Advanced Manufacturing",
        "AI Infrastructure & Cybersecurity",
        "Research, Support & Business Operations"
      ];
  const SHORT_ROLE_LABELS = {
        "AI Development & Data Roles": "AI & Data Roles",
        "Semiconductor Engineering": "Semiconductor Eng.",
        "Advanced Manufacturing": "Advanced Mfg.",
        "AI Infrastructure & Cybersecurity": "AI Infra & Security",
        "Research, Support & Business Operations": "Research & Ops"
      };
  const BASE_COUNTRIES = [
        // Founding Members (7)
        { id: 1, name: "United States", flag: "🇺🇸", group: "founding", badge: "Founding Member", weight: 2.3 },
        { id: 2, name: "Australia", flag: "🇦🇺", group: "founding", badge: "Founding Member", weight: 1.05 },
        { id: 3, name: "Israel", flag: "🇮🇱", group: "founding", badge: "Founding Member", weight: 0.95 },
        { id: 4, name: "Japan", flag: "🇯🇵", group: "founding", badge: "Founding Member", weight: 1.75 },
        { id: 5, name: "Singapore", flag: "🇸🇬", group: "founding", badge: "Founding Member", weight: 1.1 },
        { id: 6, name: "South Korea", flag: "🇰🇷", group: "founding", badge: "Founding Member", weight: 1.55 },
        { id: 7, name: "United Kingdom", flag: "🇬🇧", group: "founding", badge: "Founding Member", weight: 1.4 },

        // Later Signatories (20)
        { id: 8, name: "Netherlands", flag: "🇳🇱", group: "later", badge: "Non-signing Partner", weight: 1.2 },
        { id: 9, name: "Qatar", flag: "🇶🇦", group: "later", badge: "Signatory", weight: 0.65 },
        { id: 10, name: "United Arab Emirates", flag: "🇦🇪", group: "later", badge: "Signatory", weight: 0.9 },
        { id: 11, name: "India", flag: "🇮🇳", group: "later", badge: "Signatory", weight: 2.15 },
        { id: 12, name: "Sweden", flag: "🇸🇪", group: "later", badge: "Signatory", weight: 0.85 },
        { id: 13, name: "Finland", flag: "🇫🇮", group: "later", badge: "Signatory", weight: 0.75 },
        { id: 14, name: "Philippines", flag: "🇵🇭", group: "later", badge: "Signatory", weight: 1.35 },
        { id: 15, name: "Norway", flag: "🇳🇴", group: "later", badge: "Signatory", weight: 0.7 },
        { id: 16, name: "European Union", flag: "🇪🇺", group: "later", badge: "Signatory", weight: 1.6 },
        { id: 17, name: "Germany", flag: "🇩🇪", group: "later", badge: "Signatory", weight: 1.5 },
        { id: 18, name: "Greece", flag: "🇬🇷", group: "later", badge: "Signatory", weight: 0.65 },
        { id: 19, name: "Argentina", flag: "🇦🇷", group: "later", badge: "Signatory", weight: 0.8 },
        { id: 20, name: "Chile", flag: "🇨🇱", group: "later", badge: "Signatory", weight: 0.7 },
        { id: 21, name: "Costa Rica", flag: "🇨🇷", group: "later", badge: "Signatory", weight: 0.6 },
        { id: 22, name: "El Salvador", flag: "🇸🇻", group: "later", badge: "Signatory", weight: 0.5 },
        { id: 23, name: "Kazakhstan", flag: "🇰🇿", group: "later", badge: "Signatory", weight: 0.65 },
        { id: 24, name: "Panama", flag: "🇵🇦", group: "later", badge: "Signatory", weight: 0.55 },
        { id: 25, name: "Paraguay", flag: "🇵🇾", group: "later", badge: "Signatory", weight: 0.5 },
        { id: 26, name: "Portugal", flag: "🇵🇹", group: "later", badge: "Signatory", weight: 0.75 },
        { id: 27, name: "Italy", flag: "🇮🇹", group: "later", badge: "Signatory", weight: 1.25 }
      ];

  const TRACK_FOR_CATEGORY = {
    'AI Development & Data Roles': 'AI & Data',
    'Semiconductor Engineering': 'Semiconductor & Hardware',
    'Advanced Manufacturing': 'Advanced Manufacturing',
    'AI Infrastructure & Cybersecurity': 'Infrastructure & Security',
    'Research, Support & Business Operations': 'Business & Operations'
  };
  const FIRST_ROLE_FOR_TRACK = {
    'AI & Data': 'AI / ML Engineer',
    'Semiconductor & Hardware': 'Semiconductor Process Engineer',
    'Advanced Manufacturing': 'Manufacturing Engineer',
    'Infrastructure & Security': 'Cloud Infrastructure Engineer',
    'Business & Operations': 'Project Coordinator'
  };

  const $ = (id) => document.getElementById(id);
  const el = (tag, className = '', text = null) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== null) node.textContent = text;
    return node;
  };

  // Largest-remainder split: whole numbers that add up exactly to `total`.
  function splitExact(total, weights) {
    const sum = weights.reduce((a, b) => a + b, 0);
    const raw = weights.map((w) => (w / sum) * total);
    const out = raw.map((v) => Math.max(1, Math.floor(v)));
    let diff = total - out.reduce((a, b) => a + b, 0);
    const order = raw
      .map((v, i) => ({ i, rem: v - Math.floor(v) }))
      .sort((a, b) => b.rem - a.rem || a.i - b.i);
    for (let k = 0, guard = 0; diff !== 0 && guard < 1e7; k += 1, guard += 1) {
      const idx = order[k % order.length].i;
      if (diff > 0) { out[idx] += 1; diff -= 1; }
      else if (out[idx] > 1) { out[idx] -= 1; diff += 1; }
    }
    return out;
  }

  const countries = (() => {
    const totals = splitExact(GRAND_TOTAL_JOBS, BASE_COUNTRIES.map((c) => c.weight));
    return BASE_COUNTRIES.map((c, i) => {
      const counts = splitExact(totals[i], ROLE_WEIGHTS);
      return {
        ...c,
        total: totals[i],
        roles: ROLE_CATEGORIES.map((category, j) => ({
          category,
          shortLabel: SHORT_ROLE_LABELS[category],
          count: counts[j]
        }))
      };
    });
  })();
  const verifiedTotal = countries.reduce((sum, c) => sum + c.total, 0);

  let activeGroup = 'all';
  let activeCategory = 'all';
  let searchQuery = '';
  let selectedCountry = null;

  const section = $('globalTalent');
  if (!section) return;
  const searchInput = $('searchInput');
  const cardsGrid = $('cardsGrid');
  const emptyState = $('emptyState');
  const resultsMeta = $('resultsMeta');
  const allocationBadge = $('allocationBadge');
  const statTotalOpenings = $('statTotalOpenings');
  const statOpeningsSub = $('statOpeningsSub');
  const roleModal = $('roleModal');
  const modalFlag = $('modalFlag');
  const modalTitle = $('modalTitle');
  const modalBadge = $('modalBadge');
  const modalTotal = $('modalTotal');
  const modalRolesList = $('modalRolesList');
  const groupBtns = Array.from(section.querySelectorAll('.group-btn'));
  const catBtns = Array.from(section.querySelectorAll('.cat-pill'));
  const GROUP_ON = groupBtns[0].className;
  const GROUP_OFF = groupBtns[1].className;
  const CAT_ON = catBtns[0].className;
  const CAT_OFF = catBtns[1].className;

  allocationBadge.textContent = `Sum verified: ${verifiedTotal.toLocaleString()}`;

  function getBadgeClass(badge) {
    if (badge === 'Founding Member') return 'bg-blue-500/15 text-blue-300 border border-blue-400/30';
    if (badge === 'Non-signing Partner') return 'bg-amber-500/15 text-amber-300 border border-amber-400/30';
    return 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30';
  }

  function updateScrollLock() {
    document.body.style.overflow = roleModal.classList.contains('hidden') ? '' : 'hidden';
  }

  function syncFilterButtons() {
    groupBtns.forEach((b) => {
      const on = b.dataset.group === activeGroup;
      b.className = on ? GROUP_ON : GROUP_OFF;
      b.setAttribute('aria-pressed', String(on));
    });
    catBtns.forEach((b) => {
      const on = b.dataset.category === activeCategory;
      b.className = on ? CAT_ON : CAT_OFF;
      b.setAttribute('aria-pressed', String(on));
    });
  }

  function buildCard(country) {
    const shownCount = activeCategory === 'all'
      ? country.total
      : (country.roles.find((r) => r.category === activeCategory)?.count || 0);

    const card = el('article', 'country-card glass-card rounded-2xl p-5 flex flex-col justify-between cursor-pointer');
    card.setAttribute('tabindex', '0');
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', `View role breakdown for ${country.name}`);

    const topWrap = el('div');
    const header = el('div', 'flex items-start justify-between gap-3');
    const identity = el('div', 'flex items-center gap-3 min-w-0');
    const flag = el('span', 'text-3xl leading-none shrink-0', country.flag);
    flag.setAttribute('aria-hidden', 'true');
    const nameBox = el('div', 'min-w-0');
    nameBox.appendChild(el('h3', 'text-lg font-bold text-slate-100 truncate', country.name));
    nameBox.appendChild(el('span', `inline-flex items-center mt-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${getBadgeClass(country.badge)}`, country.badge));
    identity.append(flag, nameBox);

    const pill = el('div', 'shrink-0 text-right bg-cyan-500/10 border border-cyan-400/30 px-3 py-1.5 rounded-xl');
    pill.appendChild(el('div', 'text-base font-extrabold text-cyan-300 leading-none tabular-nums', shownCount.toLocaleString()));
    pill.appendChild(el('div', 'text-[10px] text-slate-400 font-semibold uppercase tracking-wide mt-1', activeCategory === 'all' ? 'Total' : 'Track'));
    header.append(identity, pill);
    topWrap.appendChild(header);

    const list = el('ul', 'mt-4 space-y-1.5');
    country.roles.forEach((role) => {
      const hi = activeCategory !== 'all' && role.category === activeCategory;
      const li = el('li', `flex items-center justify-between gap-2 text-xs sm:text-sm py-1.5 px-2.5 rounded-lg border ${hi ? 'bg-cyan-500/15 border-cyan-400/45 text-cyan-100' : 'bg-slate-950/55 border-slate-800/80 text-slate-300'}`);
      li.appendChild(el('span', 'font-medium truncate', role.shortLabel));
      li.appendChild(el('span', `shrink-0 text-xs font-bold tabular-nums px-2 py-0.5 rounded-md ${hi ? 'bg-cyan-400 text-slate-950' : 'bg-slate-900 border border-slate-700 text-slate-100'}`, role.count.toLocaleString()));
      list.appendChild(li);
    });
    topWrap.appendChild(list);
    card.appendChild(topWrap);

    const footer = el('div', 'mt-4 pt-3 border-t border-cyan-400/15 flex items-center justify-between gap-2');
    footer.appendChild(el('span', 'inline-flex items-center gap-1 text-xs font-semibold text-cyan-300', 'View Breakdown →'));
    const applyBtn = el('button', 'px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-cyan-500 hover:text-slate-950 border border-cyan-400/30 text-cyan-200 text-xs font-semibold transition cursor-pointer', 'Apply Now');
    applyBtn.type = 'button';
    applyBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      applyFor(country, activeCategory === 'all' ? '' : activeCategory);
    });
    footer.appendChild(applyBtn);
    card.appendChild(footer);

    card.addEventListener('click', () => openRoleModal(country));
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openRoleModal(country);
      }
    });
    return card;
  }

  function render() {
    const q = searchQuery.trim().toLowerCase();
    const filtered = countries.filter((country) => {
      if (activeGroup !== 'all' && country.group !== activeGroup) return false;
      if (q) {
        const nameHit = country.name.toLowerCase().includes(q);
        const roleHit = country.roles.some((r) => r.category.toLowerCase().includes(q));
        if (!nameHit && !roleHit) return false;
      }
      return true;
    });
    const filteredTotal = filtered.reduce((sum, c) => {
      if (activeCategory === 'all') return sum + c.total;
      const match = c.roles.find((r) => r.category === activeCategory);
      return sum + (match ? match.count : 0);
    }, 0);

    statTotalOpenings.textContent = filteredTotal.toLocaleString();
    statOpeningsSub.textContent =
      filtered.length === countries.length && activeCategory === 'all'
        ? 'Planned 27-entity coalition sum, not confirmed'
        : activeCategory !== 'all'
          ? `Filtered: ${SHORT_ROLE_LABELS[activeCategory]}`
          : `Filtered across ${filtered.length} entities`;
    resultsMeta.textContent = `Showing ${filtered.length} of ${countries.length} entities`;

    cardsGrid.innerHTML = '';
    if (filtered.length === 0) {
      emptyState.classList.remove('hidden');
      return;
    }
    emptyState.classList.add('hidden');
    const fragment = document.createDocumentFragment();
    filtered.forEach((country) => fragment.appendChild(buildCard(country)));
    cardsGrid.appendChild(fragment);
  }

  function openRoleModal(country) {
    selectedCountry = country;
    modalFlag.textContent = country.flag;
    modalTitle.textContent = country.name;
    modalBadge.textContent = country.badge;
    modalBadge.className = `inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getBadgeClass(country.badge)}`;
    modalTotal.textContent = country.total.toLocaleString();
    modalRolesList.innerHTML = '';
    country.roles.forEach((role) => {
      const pct = Math.max(4, Math.round((role.count / country.total) * 100));
      const row = el('div', 'p-3.5 rounded-xl border border-cyan-400/15 bg-slate-950/65');
      const top = el('div', 'flex items-start justify-between gap-3');
      const left = el('div');
      left.appendChild(el('div', 'text-sm font-semibold text-slate-100', role.category));
      const roleApply = el('button', 'mt-1 text-xs font-semibold text-cyan-300 hover:text-cyan-200 hover:underline cursor-pointer', 'Apply for this track →');
      roleApply.type = 'button';
      roleApply.addEventListener('click', () => applyFor(country, role.category));
      left.appendChild(roleApply);
      const right = el('div', 'text-right shrink-0');
      right.appendChild(el('div', 'text-base font-extrabold text-cyan-300 tabular-nums', role.count.toLocaleString()));
      right.appendChild(el('div', 'text-[11px] text-slate-400', `${pct}% share`));
      top.append(left, right);
      row.appendChild(top);
      const bar = el('div', 'mt-2.5 h-1.5 w-full bg-slate-800 rounded-full overflow-hidden');
      const fill = el('div', 'h-full bg-gradient-to-r from-cyan-400 to-blue-500 rounded-full');
      fill.style.width = `${pct}%`;
      bar.appendChild(fill);
      row.appendChild(bar);
      modalRolesList.appendChild(row);
    });
    roleModal.classList.remove('hidden');
    roleModal.classList.add('flex');
    updateScrollLock();
  }

  function closeRoleModal() {
    roleModal.classList.add('hidden');
    roleModal.classList.remove('flex');
    updateScrollLock();
  }

  // Hand off to the Job Fair's member-only form (sign-in and CV rules are enforced there).
  function applyFor(country, category) {
    const track = TRACK_FOR_CATEGORY[category] || null;
    const role = track ? FIRST_ROLE_FOR_TRACK[track] : null;
    const note = country ? `Preferred coalition entity: ${country.name} (${country.badge}).` : '';
    closeRoleModal();
    if (window.PXSJobFair) window.PXSJobFair.openApply(track, role, note);
  }

  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    render();
  });
  groupBtns.forEach((b) => b.addEventListener('click', () => {
    activeGroup = b.dataset.group;
    syncFilterButtons();
    render();
  }));
  catBtns.forEach((b) => b.addEventListener('click', () => {
    activeCategory = b.dataset.category;
    syncFilterButtons();
    render();
  }));
  $('resetFiltersBtn').addEventListener('click', () => {
    activeGroup = 'all';
    activeCategory = 'all';
    searchQuery = '';
    searchInput.value = '';
    syncFilterButtons();
    render();
  });
  $('closeModalBtn').addEventListener('click', closeRoleModal);
  $('modalCloseFooterBtn').addEventListener('click', closeRoleModal);
  roleModal.addEventListener('click', (e) => {
    if (e.target === roleModal) closeRoleModal();
  });
  $('modalApplyBtn').addEventListener('click', () => {
    if (selectedCountry) applyFor(selectedCountry, activeCategory === 'all' ? '' : activeCategory);
  });
  $('headerApplyBtn').addEventListener('click', () => applyFor(null, ''));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !roleModal.classList.contains('hidden')) closeRoleModal();
  });

  syncFilterButtons();
  render();
})();
