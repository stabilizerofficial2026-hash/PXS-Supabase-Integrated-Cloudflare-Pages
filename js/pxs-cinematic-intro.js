(() => {
  'use strict';
  const stage = document.querySelector('.pxs-splash__stage');
  const video = document.getElementById('pxsIntroVideo');
  const loading = document.getElementById('pxsLoading');
  let advanced = false;
  let watchdog = null;
  let durationFallback = null;

  function clearTimers() {
    if (watchdog) window.clearTimeout(watchdog);
    if (durationFallback) window.clearTimeout(durationFallback);
    watchdog = null;
    durationFallback = null;
  }

  function continueToGallery() {
    if (advanced) return;
    advanced = true;
    clearTimers();
    if (loading) loading.hidden = true;
    if (stage) stage.classList.add('is-leaving');
    window.setTimeout(() => window.location.replace('intro.html'), 850);
  }

  function showBuffering() {
    if (advanced) return;
    if (loading) {
      loading.textContent = 'PREPARING YOUR PXS EXPERIENCE…';
      loading.hidden = false;
    }
    if (watchdog) window.clearTimeout(watchdog);
    // Do not leave visitors on a stalled video indefinitely.
    watchdog = window.setTimeout(continueToGallery, 20000);
  }

  video.addEventListener('playing', () => {
    if (watchdog) window.clearTimeout(watchdog);
    watchdog = null;
    if (loading) loading.hidden = true;
  });
  video.addEventListener('waiting', showBuffering);
  video.addEventListener('stalled', showBuffering);
  video.addEventListener('ended', continueToGallery);
  video.addEventListener('error', continueToGallery);

  video.muted = true;
  video.playsInline = true;
  video.preload = 'metadata';

  // Start playback once, after the document's first paint. The old markup
  // combined HTML autoplay, an eager full-video preload and a second play()
  // call, causing unnecessary work on mobile connections.
  window.requestAnimationFrame(() => {
    const attempt = video.play();
    if (attempt && typeof attempt.catch === 'function') {
      attempt.catch(() => {
        showBuffering();
        watchdog = window.setTimeout(continueToGallery, 1800);
      });
    }
  });

  video.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(video.duration) && video.duration > 0) {
      durationFallback = window.setTimeout(continueToGallery, (video.duration + 22) * 1000);
    }
  }, { once: true });

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    continueToGallery();
  }
})();
