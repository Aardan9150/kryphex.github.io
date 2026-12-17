/* Kryphex enhancement layer: breadcrumbs, back-to-top, table wrap, link safety */
(function(){
  var skip=document.createElement('a');skip.href='#main';skip.textContent='Skip to content';
  skip.style.cssText='position:absolute;left:-9999px;top:0;background:#d6b25e;color:#000;padding:10px 16px;z-index:200';
  skip.addEventListener('focus',function(){skip.style.left='12px';skip.style.top='12px'});
  skip.addEventListener('blur',function(){skip.style.left='-9999px'});
  document.body.prepend(skip);
  var main=document.querySelector('main')||document.querySelector('section');
  if(main&&!main.id)main.id='main';
  document.querySelectorAll('a[target="_blank"]').forEach(function(a){a.rel='noopener noreferrer'});
  document.querySelectorAll('img:not([loading])').forEach(function(i){i.loading='lazy';i.decoding='async'});
  document.querySelectorAll('table').forEach(function(t){if(!t.parentElement.classList.contains('kx-table-wrap')){var w=document.createElement('div');w.className='kx-table-wrap';t.parentNode.insertBefore(w,t);w.appendChild(t)}});
  var path=location.pathname.replace(/\/$/,'');
  if(path&&path!=='/index.html'&&!document.querySelector('.kx-crumb')&&main){
    var name=(document.title||'Page').replace(/^Kryphex\s*[|—-]\s*/,'');
    var c=document.createElement('nav');c.className='kx-crumb';c.setAttribute('aria-label','Breadcrumb');
    c.innerHTML='<a href="/index.html">Kryphex</a> &nbsp;/&nbsp; '+name.replace(/</g,'&lt;');
    main.parentNode.insertBefore(c,main);
  }
  var top=document.createElement('button');top.className='kx-top';top.type='button';
  top.setAttribute('aria-label','Back to top');top.textContent='↑';
  top.addEventListener('click',function(){scrollTo({top:0,behavior:'smooth'})});
  document.body.appendChild(top);
  addEventListener('scroll',function(){top.classList.toggle('show',scrollY>700)},{passive:true});
})();
