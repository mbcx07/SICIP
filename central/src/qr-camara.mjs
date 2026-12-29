import {BinaryBitmap,HybridBinarizer,RGBLuminanceSource,QRCodeReader,DecodeHintType} from '@zxing/library'
const reader=new QRCodeReader()
const hints=new Map([[DecodeHintType.TRY_HARDER,true]])
export function decodificar({width,height,data}){
 const luminancia=new Uint8ClampedArray(width*height)
 for(let i=0,j=0;i<luminancia.length;i++,j+=4)luminancia[i]=(data[j]+2*data[j+1]+data[j+2])>>2
 try{
  const mapa=new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(luminancia,width,height)))
  return reader.decode(mapa,hints).getText()
 }catch{return null}
 finally{reader.reset()}
}
