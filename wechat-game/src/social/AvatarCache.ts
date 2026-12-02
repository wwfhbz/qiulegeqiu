/** Remote avatar images for the global board, loaded once per URL; `version` changes whenever one finishes loading. */
type Img={src:string;onload?:(()=>void)|null;onerror?:(()=>void)|null};
export class AvatarCache {
 version=0;private images=new Map<string,{img?:CanvasImageSource;failed:boolean}>();
 constructor(private create:()=>Img|undefined){}
 get(url:string|null|undefined):CanvasImageSource|undefined{
  if(!url||!/^https:\/\//.test(url))return undefined;let entry=this.images.get(url);
  if(!entry){if(this.images.size>=80)this.images.delete(this.images.keys().next().value!);entry={failed:false};this.images.set(url,entry);const e=entry;
   try{const im=this.create();if(!im){e.failed=true;return undefined;}im.onload=()=>{e.img=im as unknown as CanvasImageSource;this.version++;};im.onerror=()=>{e.failed=true;};im.src=url;}catch{e.failed=true;}}
  return entry.img;}
}
