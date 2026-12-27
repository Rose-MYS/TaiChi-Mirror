export const MIN=.25, MAX=4, STEP=.05
export const normalize=x=>typeof x==='number'&&x>=MIN&&x<=MAX?Math.round(x*20)/20:1
export function bindSpeed(select,value,change){
 const group=document.createElement('div')
 group.className='pace'
 select.before(group)
 const slider=document.createElement('input')
 Object.assign(slider,{type:'range',id:'rateSlider',min:MIN,max:MAX,step:STEP})
 slider.setAttribute('aria-label','拖动调整播放倍速')
 const label=document.createElement('label')
 label.htmlFor=slider.id;label.textContent='倍速'
 const reset=document.createElement('button')
 reset.type='button';reset.textContent='原速';reset.title='恢复为 1×'
 const custom=new Option('自选','')
 custom.hidden=true
 const choices=[.25,.5,.6,.75,1,1.25,1.5,1.75,2,2.5,3,3.5,4]
 select.replaceChildren(...choices.map(n=>new Option(n+'×',String(n))),custom)
 group.append(label,slider,select,reset)
 function set(speed,notify=true){
    const x=normalize(Number(speed))
    slider.value=x
    const text=x+'×'
    slider.title=text;slider.setAttribute('aria-valuetext',text)
    slider.style.setProperty('--filled',(x-MIN)*100/(MAX-MIN)+'%')
    if(!choices.includes(x)){custom.value=x;custom.textContent=text}
    select.value=x;reset.disabled=x===1
    if(notify)change(x)
 }
 slider.oninput=()=>set(slider.value)
 select.onchange=()=>set(select.value)
 reset.onclick=()=>set(1)
 set(value,false)
}
