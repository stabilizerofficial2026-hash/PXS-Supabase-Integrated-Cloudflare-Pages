(() => {
'use strict';
const slides=[...document.querySelectorAll('.pxs-gallery__slide')],dots=[...document.querySelectorAll('#galleryDots button')];
const prev=document.getElementById('galleryPrev'),next=document.getElementById('galleryNext'),track=document.getElementById('galleryTrack');
const zoom=document.getElementById('galleryZoom'),zoomImage=document.getElementById('galleryZoomImage'),zoomClose=document.getElementById('galleryZoomClose');
const zoomIn=document.getElementById('galleryZoomIn'),zoomOut=document.getElementById('galleryZoomOut'),zoomReset=document.getElementById('galleryZoomReset'),zoomViewport=document.getElementById('galleryZoomViewport');
let zoomLevel=1;
let current=0,touchStartX=null;
function show(index){current=(index+slides.length)%slides.length;slides.forEach((s,i)=>{const active=i===current;s.classList.toggle('is-active',active);s.setAttribute('aria-hidden',String(!active));});dots.forEach((d,i)=>{const active=i===current;d.classList.toggle('is-active',active);if(active)d.setAttribute('aria-current','true');else d.removeAttribute('aria-current');});}
function applyZoom(level){zoomLevel=Math.max(1,Math.min(2.5,level));zoomImage.classList.toggle('is-zoomed',zoomLevel>1);zoomImage.style.width=zoomLevel>1?`min(${190*zoomLevel/2}vw, ${2200*zoomLevel/2}px)`:'';if(zoomLevel===1){zoomViewport.scrollTo({left:0,top:0,behavior:'smooth'});}}
function openZoom(img){zoomImage.src=img.currentSrc||img.src;zoomImage.alt=img.alt;applyZoom(1);if(typeof zoom.showModal==='function')zoom.showModal();else zoom.setAttribute('open','');zoomClose.focus();}
function closeZoom(){if(typeof zoom.close==='function')zoom.close();else zoom.removeAttribute('open');}
prev.addEventListener('click',()=>show(current-1));next.addEventListener('click',()=>show(current+1));dots.forEach((d,i)=>d.addEventListener('click',()=>show(i)));
slides.forEach(s=>{const img=s.querySelector('img');s.querySelector('.pxs-gallery__zoom').addEventListener('click',()=>openZoom(img));img.addEventListener('click',()=>openZoom(img));});
zoomClose.addEventListener('click',closeZoom);zoom.addEventListener('click',e=>{if(e.target===zoom)closeZoom();});
zoomIn.addEventListener('click',()=>applyZoom(zoomLevel+.5));zoomOut.addEventListener('click',()=>applyZoom(zoomLevel-.5));zoomReset.addEventListener('click',()=>applyZoom(1));
document.addEventListener('keydown',e=>{if(zoom.open){if(e.key==='+'||e.key==='=')applyZoom(zoomLevel+.5);if(e.key==='-')applyZoom(zoomLevel-.5);return;}if(e.key==='ArrowLeft')show(current-1);if(e.key==='ArrowRight')show(current+1);});
track.addEventListener('touchstart',e=>{touchStartX=e.changedTouches[0].clientX;},{passive:true});
track.addEventListener('touchend',e=>{if(touchStartX===null)return;const delta=e.changedTouches[0].clientX-touchStartX;if(Math.abs(delta)>45)show(current+(delta<0?1:-1));touchStartX=null;},{passive:true});
show(0);
})();