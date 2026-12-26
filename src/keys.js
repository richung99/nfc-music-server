/* keys.js — the key block shared by the library, player and upload screens.
   Rules: every key sits on one 6-column grid; shade says what a key is for (d utility, plain/m control,
   l the one main action, a the accent); symbol top left, lowercase label bottom left; no outlines or glow. */
const KEYI={
 shuf:'<path d="M2 6h5l10 12h5M2 18h5l3-3.600M14 9.600L17 6h5"/>',
 spin:'<path class="f" d="M2 9.500h5v5H2zM9.500 9.500h5v5h-5zM17 9.500h5v5h-5z"/><path d="M4.500 2v5M4.500 17v5M12 2v5M12 17v5M19.500 2v5M19.500 17v5"/>',
 play:'<path class="f" d="M5 2l16 10L5 22z"/>',pause:'<path class="f" d="M5 3h5v18H5zM14 3h5v18h-5z"/>',stop:'<path class="f" d="M4 4h16v16H4z"/>',
 prev:'<path class="f" d="M21 4v16L8 12z"/><path d="M4 4v16"/>',next:'<path class="f" d="M3 4v16l13-8z"/><path d="M20 4v16"/>',
 rep:'<path d="M9 5H3v14h18V5h-4"/><path class="f" d="M9 .5v9l6-4.500z"/>',add:'<path d="M12 2v20M2 12h20"/>',up:'<path d="M12 22V4M4 11l8-8 8 8"/>',
 mix:'<circle cx="8.500" cy="12" r="6.500"/><circle class="f" cx="16" cy="12" r="5.500"/>',fav:'<path class="f" d="M12 1.500l3 7.300 7.800.6-6 5 1.900 7.600L12 17.900 5.300 22l1.900-7.600-6-5 7.800-.6z"/>',
 neu:'<circle cx="12" cy="12" r="10"/><path class="f" d="M17.500 6.500l-3.300 7.700-7.700 3.300 3.300-7.700z"/>',ai:'<path d="M6 6h12v12H6z"/><path class="f" d="M10 10h4v4h-4z"/><path d="M9.500 1.500V6M14.500 1.500V6M9.500 18v4.500M14.500 18v4.500M1.500 9.500H6M1.500 14.500H6M18 9.500h4.500M18 14.500h4.500"/>',
 lib:'<path d="M4 3v18M10 3v18M15.500 3.500l5 17"/>',card:'<path d="M2 5h20v14H2z"/><path class="f" d="M6 9h5v6H6z"/>',bud:'<path class="f" fill-rule="evenodd" d="M3 5h18v14H3zM7 9v4h3V9zM14 9v4h3V9z"/>',
 bk:'<path class="f" d="M19 3v18L4 12z"/>',fw:'<path class="f" d="M5 3v18l15-9z"/>',dial:'<path d="M20.500 9A9 9 0 1 0 21 12"/><path class="f" d="M23 3v8h-8z"/><path d="M12 7v10"/>',pow:'<path d="M12 1v11M7 4.500a9 9 0 1 0 10 0"/>',guest:'<circle class="f" cx="9" cy="7" r="4.500"/><path class="f" d="M1 21c0-5 3-7.500 8-7.500s8 2.500 8 7.500z"/><path d="M20 6v8M16 10h8"/>',x:'<path d="M4 4l16 16M20 4L4 20"/>',ok:'<path d="M3 12l6 7L21 4"/>'};
const keySym=i=>`<svg viewBox="0 0 24 24" aria-hidden="true">${KEYI[i]}</svg>`;
// c: classes, i: symbol, t: label, at: extra attributes (id, data-a, disabled ...)
const keyCap=(c,i,t,at='')=>`<button class="k ${c}" ${at}>${keySym(i)}<span>${t}</span></button>`;
const keyNum=(c,n,t,at='')=>`<button class="k num ${c}" ${at}><b>${n}</b><span>${t}</span></button>`;
const keyBlank=()=>'<div class="k off" aria-hidden="true"></div>';
const keyCol=()=>`<button class="k d" data-a="pal"><div class="sw6">${PAL.map(p=>`<u style="background:${p.ac}"></u>`).join('')}</div><span>colour</span></button>`;
