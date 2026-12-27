  // Applique le thème AVANT le premier rendu (évite le FOUC)
  (function(){
    try {
      var t = localStorage.getItem('ti_theme');
      if (t) document.documentElement.setAttribute('data-theme', t);
    } catch(e){}
  })();
