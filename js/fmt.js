/* 赤字・四角・書体の書式処理（紙面とカードで共通） */
var esc=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
var CJK=/[　-ヿ㐀-鿿＀-￯「」『』〈〉]/;
var L='A-Za-zÀ-ɏɐ-ʯ';
var RUN=new RegExp('[\\[(]?['+L+'](?:['+L+'0-9̀-ͯ\'’:₁₂\\-]|[ .,;/=+()\\[\\]…?!](?=[ .,;/=+()\\[\\]…?!]*['+L+'0-9]))*[.)\\]?!]?','g');
function latin(t,mode){
  if(!mode)return esc(t);
  let out='',last=0,m;RUN.lastIndex=0;
  while((m=RUN.exec(t))){
    var s=m[0],i=m.index;
    out+=esc(t.slice(last,i));
    var pv=t[i-1],nx=t[i+s.length];
    if(/^[A-Z][₁₂]?$/.test(s)&&((pv&&CJK.test(pv))||(nx&&CJK.test(nx))))out+=esc(s);
    else out+=`<span class="${mode}">${esc(s)}</span>`;
    last=i+s.length;
  }
  return out+esc(t.slice(last));
}
function fmt(s,mode){
  let h='';
  for(var p of s.split(/(⟦|⟧|⟪|⟫|\{[^}]+\})/)){
    if(p==='⟦')h+='<span class="r">';else if(p==='⟪')h+='<span class="r u">';
    else if(p==='⟧'||p==='⟫')h+='</span>';
    else if(/^\{[^}]+\}$/.test(p))h+=`<span class="bx">${esc(p.slice(1,-1))}</span>`;
    else h+=p.split('\n').map(x=>latin(x,mode)).join('<br>');
  }
  return h.replace(/[①-⑳]/g,'<span class="k">$&</span>');
}
var exLine=l=>{var bl=/^(★|\(例\)|\{諺\})/.test(l);return `<div${bl?' class="bl"':''}>${fmt(l,bl?'cn':'se')}</div>`};
var plain=s=>s.replace(/[⟦⟧⟪⟫]/g,'');
