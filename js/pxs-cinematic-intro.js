(() => {
  'use strict';
  const stage = document.querySelector('.pxs-splash__stage');
  const video = document.getElementById('pxsIntroVideo');
  const loading = document.getElementById('pxsLoading');
  let advanced = false;
  let transitionTimer = null;

  function continueToGallery() {
    if (advanced) return;
    advanced = true;
    if (loading) loading.hidden = true;
    if (stage) stage.classList.add('is-leaving');
    // Let the cinematic fade complete before changing pages.
    window.setTimeout(() => window.location.replace('intro.html'), 1400);
  }

  video.addEventListener('playing', () => {
    if (loading) loading.hidden = true;
  });
  video.addEventListener('canplay', () => {
    if (loading) loading.hidden = true;
  });
  video.addEventListener('ended', continueToGallery);
  video.addEventListener('error', continueToGallery);

  // Muted inline autoplay is the most compatible automatic playback mode on mobile.
  video.muted = true;
  video.playsInline = true;
  const attempt = video.play();
  if (attempt && typeof attempt.catch === 'function') {
    attempt.catch(() => {
      // No manual play prompt: show the poster briefly, then continue automatically.
      transitionTimer = window.setTimeout(continueToGallery, 1800);
    });
  }

  // Avoid trapping visitors on the intro if a browser never fires `ended`.
  video.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(video.duration) && video.duration > 0) {
      transitionTimer = window.setTimeout(continueToGallery, (video.duration + 8) * 1000);
    }
  }, { once: true });

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    continueToGallery();
  }
})();
