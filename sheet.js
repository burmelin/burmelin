/* Product pop-up helpers, shared by index.html and products.html.
   - Locks the page behind the pop-up, so swiping moves the pop-up, not the page.
   - The phone's Back swipe / Back button closes the pop-up instead of leaving.
   - Pulling the pop-up down from its top closes it (phones).
   Pages call BSheet.opened() after showing the pop-up and
   BSheet.closed() after hiding it. */
(function(){
  var lockedY=0,locked=false;
  function lock(){
    if(locked)return;locked=true;
    lockedY=window.scrollY||window.pageYOffset||0;
    var b=document.body.style;
    b.position='fixed';b.top=(-lockedY)+'px';b.left='0';b.right='0';b.width='100%';
  }
  function unlock(){
    if(!locked)return;locked=false;
    var b=document.body.style;
    b.position='';b.top='';b.left='';b.right='';b.width='';
    var html=document.documentElement,old=html.style.scrollBehavior;
    html.style.scrollBehavior='auto';
    window.scrollTo(0,lockedY);
    html.style.scrollBehavior=old;
  }
  function isOpen(){
    var o=document.getElementById('modalOverlay');
    return !!(o&&o.classList.contains('open'));
  }
  function ourState(){return !!(history.state&&history.state.bModal);}

  window.BSheet={
    opened:function(){
      // Add the history step first, while the page still has its scroll
      // position, so Back returns to the same spot in the list.
      if(!ourState()){try{history.pushState({bModal:1},'');}catch(e){}}
      lock();
      var m=document.getElementById('modal');
      if(m)m.scrollTop=0;
    },
    closed:function(){
      unlock();
      if(ourState()){try{history.back();}catch(e){}}
    }
  };

  // Back swipe / Back button: close the pop-up and stay on the page.
  window.addEventListener('popstate',function(){
    if(isOpen()&&typeof window.closeModal==='function')window.closeModal();
  });

  // Pull down from the top of the pop-up to close it.
  document.addEventListener('DOMContentLoaded',function(){
    var m=document.getElementById('modal');
    if(!m)return;
    var sx=0,sy=0,dy=0,mode=0; // 0 undecided, 1 pulling, 2 normal scroll/swipe
    m.addEventListener('touchstart',function(e){
      if(e.touches.length!==1){mode=2;return;}
      sx=e.touches[0].clientX;sy=e.touches[0].clientY;dy=0;
      mode=m.scrollTop<=0?0:2;
    },{passive:true});
    m.addEventListener('touchmove',function(e){
      if(mode===2)return;
      var x=e.touches[0].clientX-sx,y=e.touches[0].clientY-sy;
      if(mode===0){
        if(Math.abs(x)<6&&Math.abs(y)<6)return;
        if(y>0&&Math.abs(y)>Math.abs(x)&&m.scrollTop<=0){mode=1;m.style.transition='none';}
        else{mode=2;return;}
      }
      e.preventDefault();
      dy=Math.max(0,y);
      m.style.transform='translateY('+dy+'px)';
    },{passive:false});
    function end(){
      if(mode!==1){mode=0;return;}
      mode=0;
      m.style.transition='';
      m.style.transform='';
      if(dy>110&&typeof window.closeModal==='function')window.closeModal();
      dy=0;
    }
    m.addEventListener('touchend',end);
    m.addEventListener('touchcancel',end);
  });
})();
