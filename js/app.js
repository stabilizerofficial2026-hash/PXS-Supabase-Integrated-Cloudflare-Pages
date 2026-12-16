const toast = document.getElementById('toast');
let toastTimer;
function notify(message){
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>toast.classList.remove('show'),2600);
}
const pages = {
  overview: ['Your innovation hub.','A unified view of your PXS participation and account activity.'],
  mining: ['Mining node.','Explore node participation and mining session interface.'],
  rewards: ['Reward center.','Review reward activity when verified reward data becomes available.'],
  wallet: ['PXS wallet.','A clean view of token balances and wallet actions.'],
  market: ['Pax Silica ecosystem.','Discover the wider PXS innovation ecosystem.'],
  analytics: ['Network analytics.','Explore participation and network metrics when connected.'],
  settings: ['Account settings.','Manage your interface and account preferences.']
};
function setPage(page){
  const data = pages[page] || pages.overview;
  document.getElementById('page-title').textContent = data[0];
  document.getElementById('page-subtitle').textContent = data[1];
  document.querySelectorAll('[data-page]').forEach(el=>{
    const active = el.dataset.page === page;
    el.classList.toggle('active',active);
    el.classList.toggle('selected',active);
    if(el.classList.contains('side-link') || el.classList.contains('mobile-link')){
      if(active) el.setAttribute('aria-current','page'); else el.removeAttribute('aria-current');
    }
  });
  notify(`${data[0]} — frontend preview`);
}
document.querySelectorAll('[data-page]').forEach(el=>el.addEventListener('click',()=>setPage(el.dataset.page)));
document.querySelectorAll('[data-go]').forEach(el=>el.addEventListener('click',()=>setPage(el.dataset.go)));
document.getElementById('connectBtn').addEventListener('click',()=>notify('Wallet connection will be added during backend integration.'));
