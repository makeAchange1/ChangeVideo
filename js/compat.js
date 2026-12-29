// Fallback for browsers without canvas filters (Safari). Loaded before the editor.
(()=>{
const P=CanvasRenderingContext2D.prototype;if('filter' in P)return;
const drawImage=P.drawImage,fill=P.fill,temp=document.createElement('canvas'),steps=[];
Object.defineProperty(P,'filter',{configurable:true,get(){return this._filter||'none';},set(v){this._filter=v;}});
const save=P.save,restore=P.restore;
P.save=function(){(this._stack||(this._stack=[])).push(this._filter);save.call(this);};
P.restore=function(){if(this._stack?.length)this._filter=this._stack.pop();restore.call(this);};
const value=(f,name,d)=>{const m=f.match(new RegExp(name+'\\(([-\\d.]+)'));return m?+m[1]:d;};
function adjust(x,w,h,f){
  const b=value(f,'brightness',100)/100,c=value(f,'contrast',100)/100,s=value(f,'saturate',100)/100*(1-value(f,'grayscale',0)),a=value(f,'hue-rotate',0)*Math.PI/180;
  if(b===1&&c===1&&s===1&&!a)return;
  const img=x.getImageData(0,0,w,h),d=img.data,cos=Math.cos(a),sin=Math.sin(a);
  const m=[.213+cos*.787-sin*.213,.715-cos*.715-sin*.715,.072-cos*.072+sin*.928,.213-cos*.213+sin*.143,.715+cos*.285+sin*.14,.072-cos*.072-sin*.283,.213-cos*.213-sin*.787,.715-cos*.715+sin*.715,.072+cos*.928+sin*.072];
  for(let i=0;i<d.length;i+=4){
    let r=(d[i]*b-127.5)*c+127.5,g=(d[i+1]*b-127.5)*c+127.5,u=(d[i+2]*b-127.5)*c+127.5;
    const l=.213*r+.715*g+.072*u;r=l+(r-l)*s;g=l+(g-l)*s;u=l+(u-l)*s;
    if(a){const R=r,G=g,U=u;r=m[0]*R+m[1]*G+m[2]*U;g=m[3]*R+m[4]*G+m[5]*U;u=m[6]*R+m[7]*G+m[8]*U;}
    d[i]=r;d[i+1]=g;d[i+2]=u;
  }
  x.putImageData(img,0,0);
}
const layer=ctx=>{temp.width=ctx.canvas.width;temp.height=ctx.canvas.height;return temp.getContext('2d',{willReadFrequently:true});};
const paste=(ctx,source,blur)=>{
  ctx.save();ctx.setTransform(1,0,0,1,0,0);
  if(blur>.5){
    // halve repeatedly so that every pixel contributes, then enlarge
    let from=source,w=source.width,h=source.height,i=0;
    for(let n=Math.max(1,Math.round(Math.log2(blur))+1);n&&w>2&&h>2;n--,i++){
      const step=steps[i]||(steps[i]=document.createElement('canvas'));step.width=w=Math.ceil(w/2);step.height=h=Math.ceil(h/2);
      drawImage.call(step.getContext('2d'),from,0,0,w,h);from=step;}
    drawImage.call(ctx,from,0,0,source.width,source.height);
  }
  else drawImage.call(ctx,source,0,0);
  ctx.restore();
};
P.drawImage=function(...args){
  const f=this._filter;if(!f||f==='none')return drawImage.apply(this,args);
  const x=layer(this);x.setTransform(this.getTransform());drawImage.apply(x,args);x.setTransform(1,0,0,1,0,0);adjust(x,temp.width,temp.height,f);paste(this,temp,value(f,'blur',0));
};
// The current path can't be copied between canvases, so rectangles and ellipses are also recorded
const begin=P.beginPath;P.beginPath=function(){this._path=new Path2D();begin.call(this);};
for(const name of ['rect','ellipse']){const base=P[name];P[name]=function(...a){this._path?.[name](...a);base.apply(this,a);};}
P.fill=function(...args){
  const blur=value(this._filter||'','blur',0);if(blur<=0||!this._path||args.length)return fill.apply(this,args);
  const x=layer(this);x.setTransform(this.getTransform());x.fillStyle=this.fillStyle;fill.call(x,this._path);paste(this,temp,blur);
};
})();
