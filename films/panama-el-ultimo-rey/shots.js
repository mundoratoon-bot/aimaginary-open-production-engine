catGo(-557,1480,Math.PI/2+.08);
var P=(s,o,y)=>bridgeP(s,o,y);
var S={
s1:{p:[2150,20,40],t:[2040,125,-900],fov:56,time:4,hud:{place:'BAHÍA DE PANAMÁ',sub:'ENTRANDO POR EL MAR',v:310,i:0,n:1,line:'Base, aquí Tucán. Entro por la bahía.'},focus:[2350,0,-900],nearR:520},
s2:{p:[1430,205,-1640],t:[1272,165,-1862],fov:58,time:15,roll:.06,hud:{place:'EL TORNILLO',sub:'CALLE 50 · OBARRIO',v:96,i:1,n:5,line:'Le doy la vuelta al Tornillo. Aquí no está.'},focus:[1275,60,-1850],nearR:330},
s3:{p:[-448,5.0,118],t:[-250,13,-141],prev:{p:[-451.2,5.0,122],t:[-253.2,13,-137]},fov:66,time:27.4,mb:.42,hud:{place:'CINTA COSTERA',sub:'A RAS DE CALLE',v:148,i:2,n:8,line:'Puro taxi y puro tranque.'},focus:[-370,0,20],nearR:200},
s4:{p:[-494,21,1466],t:[-557,22,1481],fov:66,time:39,hud:{place:'CASCO ANTIGUO',sub:'CATEDRAL · PLAZA MAYOR',v:64,i:3,n:11,line:'Casco despejado. Ni una pista.'},focus:[-540,0,1480],nearR:170},
s5:{p:P(530,40,24),t:P(600,0,9),fov:50,time:52,drain:1,bus:578,hud:{place:'PUENTE DE LAS AMÉRICAS',sub:'CIUDAD SIN COLOR',v:88,i:4,n:16,st:'¡AHÍ ESTÁ!',line:'¡Ahí va! ¡El último Diablo Rojo!',box:{p:P(578,2.1,1.8),s:120,h:80,t:'DIABLO ROJO'}},focus:P(576,0,0),nearR:200},
s6:{p:P(616,7.4,1.5),t:P(603,2.2,2.5),fov:50,time:56,drain:1,bus:600,hud:{place:'PUENTE DE LAS AMÉRICAS',sub:'OBJETIVO LOCALIZADO',v:42,i:4,n:17,st:'¡AHÍ ESTÁ!',line:'Buenos días, mi rey.'},focus:P(600,0,0),nearR:90},
};
