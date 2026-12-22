export function panelPersonal(id,button,title,content){
 const panel=document.createElement('section')
 panel.className='sicip-coberturas personal-module'
 panel.dataset.sicipModulePanel=id
 panel.innerHTML='<header class="coverage-head"><div><p class="pm-eyebrow">Departamento de Personal</p><h1></h1></div></header>'+content
 panel.querySelector('h1').textContent=title
 window.SICIPModuleHost.mount(panel,button)
 return panel
}
