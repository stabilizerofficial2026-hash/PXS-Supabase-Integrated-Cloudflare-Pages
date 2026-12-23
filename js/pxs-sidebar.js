(() => {
  'use strict';
  const sidebar = document.getElementById('pxsSidebar');
  if (!sidebar) return;
  const toggle = document.getElementById('pxsSidebarToggle');
  const mobileToggle = document.getElementById('pxsMobileSidebarToggle');
  const backdrop = document.getElementById('pxsSidebarBackdrop');
  const mobileQuery = window.matchMedia('(max-width: 700px)');
  const setMobileOpen = open => {
    document.body.classList.toggle('pxs-mobile-sidebar-open', open && mobileQuery.matches);
    mobileToggle?.setAttribute('aria-expanded', String(open && mobileQuery.matches));
    mobileToggle?.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    if (backdrop) backdrop.hidden = !(open && mobileQuery.matches);
  };
  mobileToggle?.addEventListener('click', () => setMobileOpen(!document.body.classList.contains('pxs-mobile-sidebar-open')));
  backdrop?.addEventListener('click', () => { setMobileOpen(false); mobileToggle?.focus(); });
  mobileQuery.addEventListener?.('change', event => { setMobileOpen(false); if (!event.matches) document.body.classList.remove('pxs-mobile-sidebar-open'); });
  const search = document.getElementById('pxsSidebarSearch');
  const empty = document.getElementById('pxsSidebarEmpty');
  const links = [...sidebar.querySelectorAll('.side-link')];
  const setCollapsed = collapsed => {
    document.body.classList.toggle('pxs-sidebar-collapsed', collapsed);
    toggle?.setAttribute('aria-expanded', String(!collapsed));
    toggle?.setAttribute('aria-label', collapsed ? 'Expand sidebar' : 'Collapse sidebar');
    if (toggle) toggle.title = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  };
  toggle?.addEventListener('click', () => setCollapsed(!document.body.classList.contains('pxs-sidebar-collapsed')));
  document.getElementById('pxsSidebarBack')?.addEventListener('click', () => {
    if (mobileQuery.matches) { setMobileOpen(false); mobileToggle?.focus(); }
    else setCollapsed(true);
  });
  search?.addEventListener('input', () => {
    const query = search.value.trim().toLocaleLowerCase();
    let visible = 0;
    links.forEach(link => {
      const match = !query || link.textContent.toLocaleLowerCase().includes(query);
      link.hidden = !match;
      if (match) visible++;
    });
    sidebar.querySelectorAll('.sidebar-group').forEach(group => {
      group.hidden = !group.querySelector('.side-link:not([hidden])');
    });
    if (empty) empty.hidden = visible !== 0;
  });
  search?.addEventListener('keydown', event => {
    if (event.key === 'Escape') { search.value = ''; search.dispatchEvent(new Event('input')); search.blur(); }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && document.body.classList.contains('pxs-mobile-sidebar-open')) {
      setMobileOpen(false); mobileToggle?.focus(); return;
    }
    if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey &&
        !['INPUT','TEXTAREA'].includes(document.activeElement?.tagName) &&
        !document.activeElement?.isContentEditable && window.matchMedia('(min-width: 701px)').matches) {
      event.preventDefault(); search?.focus();
    }
  });
  sidebar.querySelectorAll('.side-link[data-page]').forEach(link => {
    link.addEventListener('click', () => {
      sidebar.querySelectorAll('.side-link[data-page]').forEach(item => item.classList.remove('selected'));
      link.classList.add('selected');
      if (mobileQuery.matches) setMobileOpen(false);
    });
  });
  sidebar.hidden = false;
  sidebar.querySelectorAll('a.side-link').forEach(link => link.addEventListener('click', () => {
    if (mobileQuery.matches) setMobileOpen(false);
  }));
})();