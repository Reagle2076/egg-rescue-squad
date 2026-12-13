window.qa={G,UI,SFX,makeRobotData,wakeDragon,pickUp,Input,Render,Art,update,paint,startLevel,finishLevel,
  frame:()=>G.S?.ticks||0,step(n){while(n-->0)tick();paint()},
  enter(index){UI.intro(index);UI.play();paint()}
};


window.readyPreview=true;