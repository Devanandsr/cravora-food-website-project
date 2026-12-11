/* Menu data and constants for Cravora */
export const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const dishImg=n=>'/images/dishes/'+slug(n)+'.png';
const R=[
{id:2,n:'Bun & Co',c:'burger',rt:4.5,it:[['Smash Burger','🍔',199,'burger',0],['Crispy Fries','🍟',99,'fries',1],['Chicken Wrap','🌯',159,'pizza',0]]},
{id:3,n:'Napoli Oven',c:'pizza',rt:4.7,it:[['Margherita','🍕',269,'pizza',1],['Pepperoni','🍕',329,'pizza',0],['Garlic Bread','🥖',129,'pizza',1]]}];
const ALL=R.flatMap(r=>r.it.map((d,k)=>({rid:r.id,k,r:r.n,c:r.c,rt:r.rt,n:d[0],e:d[1],p:d[2],m:d[3],v:d[4],img:dishImg(d[0])})));
const CATM={all:'burger',burger:'burger',pizza:'pizza'};
const TH={all:['#3b2412','#1f1710','#171717'],burger:['#5a2a0e','#2b160a','#150c06'],pizza:['#5a1a14','#2b0f0c','#140807'],sushi:['#0e4a52','#082a30','#04141a'],dessert:['#5a1a42','#2b0d20','#14060f'],indian:['#5a3a0a','#2b1c07','#140d04']};
const SIZES=[['Small',0],['Medium',40],['Large',80]],SZ=[.82,1,1.22],SPICE=['Mild','Medium','Hot'],XT=[['Extra cheese',30],['Extra sauce',20],['Add egg',25],['Side salad',35]];
const ST=['Order placed','Preparing','On the way','Delivered'];
export{dishImg,R,ALL,CATM,TH,SIZES,SZ,SPICE,XT,ST};
