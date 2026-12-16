// Give each visit a different pair of hosts. Skip embeds, apps without
// headings, and the deals page, which already has its own dog animation.
(() => {
  if (window.self !== window.top || document.querySelector('.deal-runner')) return;
  function visit() {
    const home = document.querySelector('.candy-home');
    const slots = [...document.querySelectorAll(home ? '.section-head h2, .creative .group-label' : 'h1,h2,h3')]
      .filter(el => el.offsetWidth && !el.children.length && el.textContent.trim() &&
        !el.closest('nav,button,a,dialog,form,[aria-hidden="true"],[contenteditable]') &&
        !['flex','grid'].includes(getComputedStyle(el).display));
    const dogs = ['tidbit','sugarfoot'];
    if (Math.random()<.5) dogs.reverse();
    while (slots.length && dogs.length) {
      const heading = slots.splice(Math.floor(Math.random()*slots.length),1)[0];
      const dog = dogs.pop();
      const img = new Image();
      img.alt = '';
      img.className = 'rcl-visitor';
      img.src = '/mascots/'+dog+'-original.svg';
      img.style.cssText = 'display:inline-block;vertical-align:middle;width:1.45em;height:1.45em;max-width:72px;max-height:72px;margin:-.23em 0 -.23em .16em;pointer-events:none;object-fit:contain';
      const height = heading.offsetHeight;
      heading.append(img);
      if (heading.offsetHeight > height+3 || heading.scrollWidth > heading.clientWidth+1) {
        img.remove();
        dogs.push(dog);
      }
    }
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',visit,{once:true});
  else requestAnimationFrame(visit);
})();
