// Galerie des carnets : agrandissement, flèches, swipe, clavier. Sans dépendance.
(function () {
  var links = [].slice.call(document.querySelectorAll('.cv-gal a'));
  if (!links.length) return;
  var i = 0, box, img, cap, n, x0 = null;
  function build() {
    box = document.createElement('div');
    box.className = 'cv-lb';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.innerHTML = '<button class="cv-lb-x" aria-label="Fermer">✕</button><button class="cv-lb-p" aria-label="Photo précédente">‹</button><img alt=""><button class="cv-lb-n" aria-label="Photo suivante">›</button><div class="cv-lb-c"></div>';
    document.body.appendChild(box);
    img = box.querySelector('img'); cap = box.querySelector('.cv-lb-c');
    box.querySelector('.cv-lb-x').onclick = close;
    box.querySelector('.cv-lb-p').onclick = function (e) { e.stopPropagation(); go(-1); };
    box.querySelector('.cv-lb-n').onclick = function (e) { e.stopPropagation(); go(1); };
    box.addEventListener('click', function (e) { if (e.target === box) close(); });
    box.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    box.addEventListener('touchend', function (e) { if (x0 === null) return; var d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 40) go(d < 0 ? 1 : -1); x0 = null; });
  }
  function show() {
    var a = links[i];
    img.src = a.getAttribute('href');
    img.alt = a.querySelector('img').alt || '';
    cap.textContent = (i + 1) + ' / ' + links.length;
    var nx = links[(i + 1) % links.length]; if (nx) { var p = new Image(); p.src = nx.getAttribute('href'); }
  }
  function open(k) { if (!box) build(); i = k; show(); box.classList.add('on'); document.documentElement.style.overflow = 'hidden'; }
  function close() { box.classList.remove('on'); document.documentElement.style.overflow = ''; img.removeAttribute('src'); }
  function go(d) { i = (i + d + links.length) % links.length; show(); }
  links.forEach(function (a, k) { a.addEventListener('click', function (e) { e.preventDefault(); open(k); }); });
  document.addEventListener('keydown', function (e) {
    if (!box || !box.classList.contains('on')) return;
    if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1);
  });
})();
