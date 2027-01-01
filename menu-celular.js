/* Menu do celular: cria o botão ☰ e a gaveta a partir do menu do próprio cabeçalho. */
(function(){
  'use strict';
  var nav=document.querySelector('header .menu, header .tsa-menu');
  if(!nav) return;
  var header=nav.closest('header');
  var cta=header.querySelector('.desktop-cta, .mobile-cta, .tsa-explore');
  var btn=document.createElement('button');
  btn.type='button'; btn.className='tsa-burger'; btn.setAttribute('aria-expanded','false');
  btn.setAttribute('aria-controls','tsa-gaveta'); btn.setAttribute('aria-label','Abrir menu');
  btn.innerHTML='<span></span><span></span><span></span>';
  var gav=document.createElement('div');
  gav.id='tsa-gaveta'; gav.className='tsa-gaveta'; gav.hidden=true;
  var html='<nav aria-label="Menu" class="tsa-gaveta-in">';
  Array.prototype.forEach.call(nav.children,function(el){
    if(el.tagName==='A'){
      var home=el.classList.contains('tsa-home-link');
      html+='<a class="tsa-gaveta-solto'+(home?' tsa-gaveta-home':'')+'" href="'+el.getAttribute('href')+'">'+el.textContent.trim()+'</a>';
    }else{
      var b=el.querySelector('button'), links=el.querySelectorAll('.menu-tools-panel a, .tsa-panel a');
      if(!b||!links.length) return;
      html+='<details class="tsa-gaveta-grupo"><summary>'+b.textContent.trim()+'</summary><div>';
      Array.prototype.forEach.call(links,function(a){html+=a.outerHTML;});
      html+='</div></details>';
    }
  });
  if(cta) html+='<a class="tsa-gaveta-cta" href="'+cta.getAttribute('href')+'">Área do aluno</a>';
  gav.innerHTML=html+'</nav>';
  (cta&&cta.parentNode?cta.parentNode:nav.parentNode).appendChild(btn);
  document.body.appendChild(gav);
  function abrir(on){
    btn.setAttribute('aria-expanded',on?'true':'false');
    btn.setAttribute('aria-label',on?'Fechar menu':'Abrir menu');
    gav.hidden=!on; document.documentElement.classList.toggle('tsa-gaveta-aberta',on);
    if(on) gav.style.top=Math.max(0,header.getBoundingClientRect().bottom)+'px';
  }
  btn.addEventListener('click',function(){abrir(gav.hidden);});
  gav.addEventListener('click',function(e){ if(e.target===gav||e.target.closest('a')) abrir(false); });
  document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&!gav.hidden){abrir(false);btn.focus();} });
  function ajustar(){
    var escondido=getComputedStyle(nav).display==='none';
    btn.style.display=escondido?'':'none';
    if(!escondido&&!gav.hidden) abrir(false);
  }
  window.addEventListener('resize',ajustar); ajustar();
})();
