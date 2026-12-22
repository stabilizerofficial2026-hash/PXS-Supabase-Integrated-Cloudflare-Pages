(function(){
  // Curated, sourced Pax Silica updates. Edit this list to add or change slides.
  var ITEMS=[
    {date:'12 Dec 2025',tag:'LAUNCH',title:'Pax Silica launches in Washington',text:'Partner nations signed the Pax Silica Declaration at a summit in Washington, D.C., to secure AI and chip supply chains.',url:'https://advocatetanmoy.com/how-pax-silica-is-created-to-support-the-ai-supply-chain-for-us/',source:'Advocate Tan Moy'},
    {date:'Ongoing',tag:'FOCUS',title:'Built around AI supply chains',text:'Public reporting describes Pax Silica as a U.S.-led effort to reduce Western reliance on Chinese suppliers for AI infrastructure.',url:'https://letsdatascience.com/news/us-launches-pax-silica-to-secure-ai-supply-chains-121a6080',source:'Let’s Data Science'},
    {date:'2026 Summit',tag:'MEMBERS',title:'Ten more partners sign on',text:'At the 2026 Pax Silica Summit, ten additional partners signed the declaration and joined the initiative.',url:'https://www.miragenews.com/pax-silica-1700308/',source:'Mirage News'},
    {date:'26 Jun 2026',tag:'EUROPE',title:'Italy joins Pax Silica',text:'A June 2026 report says Italy has joined the Pax Silica initiative.',url:'https://www.mexc.com/news/1175673',source:'MEXC News'},
    {date:'20 Aug 2026',tag:'PHILIPPINES',title:'Senators press for transparency',text:'At a Senate hearing, senators who largely favored Pax Silica raised concerns about the lack of public information on it.',url:'https://www.philstar.com/cebu-sports/2026/08/20/2550454/pax-silica',source:'The Philippine Star'}
  ];
  var root=document.getElementById('psNews');
  if(!root)return;
  var track=root.querySelector('.ps-track'),dots=root.querySelector('.ps-dots');
  var i=0,timer=null,reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  var FEED_URL='https://pax-silica-news.pxs-innovation-token.workers.dev/';
  function build(list){
  ITEMS=list;
  track.innerHTML=ITEMS.map(function(it,n){
    return '<article class="ps-slide" data-i="'+n+'" aria-roledescription="slide" aria-label="'+(n+1)+' of '+ITEMS.length+'">'+
      '<div class="ps-meta"><span class="ps-tag">'+esc(it.tag)+'</span><span>'+esc(it.date)+'</span></div>'+
      '<h3>'+esc(it.title)+'</h3><p>'+esc(it.text)+'</p>'+
      '<a href="'+esc(it.url)+'" target="_blank" rel="noopener noreferrer">Read at '+esc(it.source)+' ↗</a></article>';
  }).join('');
  dots.innerHTML=ITEMS.map(function(_,n){return '<button type="button" aria-label="Show update '+(n+1)+'" data-go="'+n+'"></button>';}).join('');
  i=0;show(0);
  }
  function show(n){
    i=(n+ITEMS.length)%ITEMS.length;
    track.style.transform='translateX(-'+(i*100)+'%)';
    Array.prototype.forEach.call(dots.children,function(d,k){d.setAttribute('aria-current',k===i?'true':'false');});
  }
  function start(){ if(reduce||timer)return; timer=setInterval(function(){show(i+1);},6000); }
  function stop(){ clearInterval(timer); timer=null; }
  root.querySelector('.ps-prev').addEventListener('click',function(){show(i-1);});
  root.querySelector('.ps-next').addEventListener('click',function(){show(i+1);});
  dots.addEventListener('click',function(e){var b=e.target.closest('button');if(b)show(+b.dataset.go);});
  root.addEventListener('mouseenter',stop);root.addEventListener('mouseleave',start);
  root.addEventListener('focusin',stop);root.addEventListener('focusout',start);
  var sx=null;
  root.addEventListener('touchstart',function(e){sx=e.touches[0].clientX;stop();},{passive:true});
  root.addEventListener('touchend',function(e){if(sx!==null){var dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>40)show(i+(dx<0?1:-1));}sx=null;start();});
  build(ITEMS);start();
  if(window.fetch){fetch(FEED_URL,{headers:{Accept:'application/json'}}).then(function(r){return r.ok?r.json():null;}).then(function(d){
    if(!d||!Array.isArray(d.items)||d.items.length<3)return;
    var live=d.items.slice(0,8).map(function(x){return {date:x.date||'Latest',tag:'NEWS',title:x.title,text:'Recent coverage of Pax Silica.',url:x.url,source:x.source||'Google News'};});
    stop();build(live);start();
  }).catch(function(){});}
})();
