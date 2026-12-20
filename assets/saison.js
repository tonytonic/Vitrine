/* Vezoria · accueil : affiche le « bon plan du mois » (12 blocs dans la page, un seul visible) et fait tourner les astuces. Fichier séparé : la CSP bloque les scripts écrits dans la page. */
(function(){ try {
  var now = new Date(), m = now.getMonth() + 1;
  var all = document.querySelectorAll('section.saison[data-m]'), cur = null;
  for (var i = 0; i < all.length; i++) {
    var on = +all[i].getAttribute('data-m') === m;
    if (on) { all[i].hidden = false; cur = all[i]; } else all[i].hidden = true;
  }
  if (!cur) return;
  // Jour de l'année : sert à faire tourner les destinations et l'astuce du jour
  var j = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 864e5);
  // 1) Destinations : on fait tourner l'ordre chaque jour (les 4 premières changent)
  var box = cur.querySelector('.cards');
  if (box && box.children.length > 4) {
    var c = Array.prototype.slice.call(box.children), k = j % c.length;
    c.slice(k).concat(c.slice(0, k)).forEach(function(n){ box.appendChild(n); });
  }
  // 2) Astuce du jour : une astuce Vezoria différente chaque jour, en plus des astuces du mois
  var A = [
    'Crée le voyage dans Vezoria et envoie le lien : chacun ajoute ses idées, ses réservations et ses dépenses.',
    'Le budget partagé calcule tout seul « qui doit quoi à qui » : fini les comptes à la fin du séjour.',
    'Ajoute un échéancier à tes réservations : Vezoria te dit combien mettre de côté chaque mois.',
    'Les billets et réservations restent consultables hors ligne, même sans réseau à l’étranger.',
    'La valise intelligente adapte la liste à la météo et à la durée du voyage.',
    'Ta famille peut suivre ton voyage depuis un simple lien, sans installer d’appli.',
    'Le PDF du voyage regroupe programme, réservations avec QR code et budget : pratique à imprimer.',
    'Ajoute tes photos à l’étape du jour : à la fin, le carnet de voyage est déjà prêt.',
    'Compare plusieurs destinations avant de choisir : météo, budget par jour et durée idéale.',
    'Note les horaires et les prix des visites dans le programme : le coût de chaque journée s’affiche tout seul.'
  ];
  var ul = cur.querySelector('ul');
  if (ul) {
    var li = document.createElement('li'), b = document.createElement('b');
    b.textContent = '💡 Astuce du jour : ';
    li.appendChild(b); li.appendChild(document.createTextNode(A[j % A.length]));
    ul.appendChild(li);
  }
} catch (e) {} })();
