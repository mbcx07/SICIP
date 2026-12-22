import {mostrarDocumento} from './documento-visor.mjs'
export function convenioTxt(){
 const paginas=Array.from({length:8},(_,i)=>'<img style="display:block;width:100%;break-after:page" alt="Convenio TXT, página '+(i+1)+'" src="/sicip-central/convenio-txt/'+(i+1)+'.jpg">').join('')
 const d=mostrarDocumento('<style>@page{size:letter;margin:0}body{margin:0}img:last-child{break-after:auto!important}</style>'+paginas,{titulo:'Convenio TXT 2026 · Lineamientos desde la página 4'})
 return d
}
