(() => {
  'use strict';
  const stage = document.querySelector('.pxs-splash__stage');
  const video = document.getElementById('pxsIntroVideo');
  const loading = document.getElementById('pxsLoading');
  let advanced = false, startTimer = null, stallTimer = null, hardStopTimer = null;
  function clearTimers() {
    [startTimer, stallTimer, hardStopTimer].forEach(timer => { if (timer !== null) window.clearTimeout(timer); });
    startTimer = stallTimer = hardStopTimer = null;
  }
  function continueToGallery() {
    if (advanced) return;
    advanced = true; clearTimers();
    if (loading) loading.hidden = true;
    if (video) video.pause();
    if (stage) stage.classList.add('is-leaving');
    window.setTimeout(() => window.location.replace('intro.html'), 900);
  }
  function showLoading() { if (loading && !advanced) loading.hidden = false; }
  function resetStallTimer() {
    if (stallTimer !== null) window.clearTimeout(stallTimer);
    stallTimer = window.setTimeout(continueToGallery, 15000);
  }
  video.addEventListener('playing', () => {
    if (loading) loading.hidden = true;
    if (stallTimer !== null) window.clearTimeout(stallTimer);
    stallTimer = null;
    if (startTimer !== null) window.clearTimeout(startTimer);
    startTimer = null;
  });
  video.addEventListener('waiting', () => { showLoading(); resetStallTimer(); });
  video.addEventListener('stalled', () => { showLoading(); resetStallTimer(); });
  video.addEventListener('canplay', () => { if (!video.paused && loading) loading.hidden = true; });
  video.addEventListener('ended', continueToGallery);
  video.addEventListener('error', continueToGallery);
  video.muted = true; video.playsInline = true;
  startTimer = window.setTimeout(continueToGallery, 18000);
  const attempt = video.play();
  if (attempt && typeof attempt.catch === 'function') {
    attempt.catch(() => {
      showLoading();
      if (startTimer !== null) window.clearTimeout(startTimer);
      startTimer = window.setTimeout(continueToGallery, 12000);
    });
  }
  video.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(video.duration) && video.duration > 0) hardStopTimer = window.setTimeout(continueToGallery, (video.duration + 20) * 1000);
  }, { once: true });
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) continueToGallery();
})();
