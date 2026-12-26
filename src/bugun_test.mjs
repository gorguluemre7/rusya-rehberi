// Which stop is "next": node src/bugun_test.mjs   (invented day, no browser needed)
import assert from 'node:assert';
import {choose,when} from './app/bugun.js';
const st=(id,saat,tur='gezi')=>({id,saat,tur}),S=[st('a','09.00'),st('b','10.00'),st('mola','12.00','mola'),st('c','13.00'),st('d','15.00')],at=(h,m=0)=>h*60+m;
const n=(marks,now,pin)=>S[choose(S,marks,now,pin).n]?.id,left=(marks,now,pin)=>choose(S,marks,now,pin).left.map(d=>d.id).join();
assert.equal(n({},at(7)),'a');                                   // before the day starts
assert.equal(n({},at(13,20)),'c');assert.equal(left({},at(13,20)),'a,b'); // nothing marked: the clock decides
assert.equal(n({a:'gezdim'},at(10,40)),'b');                      // running late: the clock does not skip a sight
assert.equal(n({a:'gezdim',b:'disaridan'},at(12,10)),'mola');
assert.equal(n({a:'gezdim',b:'disaridan'},at(13,5)),'c');         // a break ends by itself
assert.equal(n({d:'atladim'},at(9,5)),'a');                       // skipping a later stop in advance passes over nothing
assert.equal(n({a:'gezdim',b:'sonra'},at(10,5)),'mola');assert.equal(left({a:'gezdim',b:'sonra'},at(10,5)),'b');
assert.equal(n({a:'gezdim',c:'gezdim'},at(13,30),'b'),'b');       // chosen by hand
assert.equal(n({a:'gezdim',b:'gezdim',c:'gezdim'},at(13,30),'b'),'d'); // and back to the order once it is marked
assert.equal(S[choose(S,{a:'gezdim'},at(15,30)).later].id,'d');   // far behind: offered, not forced
assert.equal(choose(S,{a:'gezdim'},at(10,30)).later,-1);
assert.equal(n({a:'gezdim',b:'gezdim',c:'gezdim',d:'gezdim',mola:'gezdim'},at(16)),undefined);
assert.equal(choose([],{},at(9)).n,0);
assert.equal(when(S,0,at(7,45)),'1 sa 15 dk sonra');assert.equal(when(S,0,at(9,30)),'şimdi');assert.equal(when(S,0,at(10,40)),'plandan 1 sa 40 dk geride');assert.equal(when(S,4,at(18)),'şimdi');
console.log('tamam');
