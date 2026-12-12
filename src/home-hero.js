(function () {
  'use strict';

  var hero = document.querySelector('.home-page main > .hero');
  var header = document.querySelector('.site-header');
  var headerInner = document.querySelector('.header-inner');
  if (!hero || !header || !headerInner) return;

  document.body.classList.add('home-hero-enabled');
  function updateHeader() {
    document.body.classList.toggle('hero-header', hero.getBoundingClientRect().bottom > headerInner.getBoundingClientRect().bottom);
  }
  window.addEventListener('scroll', updateHeader, { passive: true });
  window.addEventListener('resize', updateHeader);
  updateHeader();
}());
