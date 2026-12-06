const assert=require('node:assert/strict');
const test=require('node:test');
require(process.env.EON_SUBS_MODULE||'./app/src/main/assets/finance/assets/asil/subscriptions.js');
const u=global.ASILSubscriptions;
const commands=[
['Doğalgaz abone numarasını sisteme kaydet','save','dogalgaz',null],
['dogalgaz abone numarasini kaydet','save','dogalgaz',null],
['Su aboneliğini ekler misin?','save','su',null],
['Elektrik tesisat numarasını ofise kaydet','save','elektrik','ofis'],
['Evin doğalgaz abone numarasını güncelle','save','dogalgaz','ev'],
['Abone numarasını kaydet','which',undefined,undefined],
['Elektrik ve su abone numarasını kaydet','clarify',undefined,undefined],
['Doğalgaz abone numarasını kaydetme','decline',undefined,undefined],
['Su abone numaramı sil','remove','su',undefined],
['Bu ay ev doğalgaz ne kadar?','query','dogalgaz','ev'],
['Geçen ay ofisin elektriği ne kadar?','query','elektrik','ofis'],
['Ofis su faturası ne kadar?','query','su','ofis'],
['Ev ve ofis su faturası ne kadar?','query','su','both'],
['Aralık doğalgaz faturası ne kadar?','period',undefined,undefined],
['Gelecek ay elektrik faturası ne kadar?','period',undefined,undefined],
['Şu faturayı göster',undefined,undefined,undefined],
['Şu fatura ne kadar?',undefined,undefined,undefined],
['Bu ay market kaç lira?',undefined,undefined,undefined],
['Elektriğe 200 lira ödedim kaydet',undefined,undefined,undefined],
['Peki geçen ay?',undefined,undefined,undefined],
// v23.10.4: ödeme girişleri finans taslağına kalır, abonelik modülü karışmaz
['Elektriğe 200 lira ödedim',undefined,undefined,undefined],
['Doğalgaza 850 lira ödedim',undefined,undefined,undefined],
['Su faturası 300 lira',undefined,undefined,undefined],
['Elektrik faturası 450 lira geldi',undefined,undefined,undefined],
['Ev doğalgaz faturası 2 bin lira',undefined,undefined,undefined],
['Doğalgaz faturasını ödedim',undefined,undefined,undefined],
['elektriğe iki yüz lira ödedim',undefined,undefined,undefined],
['Dün su faturasını 120 liraya ödedim',undefined,undefined,undefined],
['Geçen ay doğalgaza ne kadar ödedim?','query','dogalgaz',null],
['Doğalgaz faturası ödendi mi?','query','dogalgaz',null],
// tür söylenmemiş abonelik cümlesi takip sorusuna döner
['abone umarız','which',undefined,undefined],
['abone numaramız','which',undefined,undefined],
// internet ve telefon
['İnternet abone numarasını kaydet','save','internet',null],
['Ofis telefon abone numarasını kaydet','save','telefon','ofis'],
['İnternet faturası ne kadar?','query','internet',null],
['İş yerinin elektrik abone numarasını kaydet','save','elektrik','ofis'],
// abonelik soruları
['Su aboneliğim ne kadar?','query','su',null],
['Doğalgaz aboneliğini sil','remove','dogalgaz',undefined],
['Doğalgaz abone numarasını söyle','private','dogalgaz',undefined],
['Şu abone numarasını kaydet','which',undefined,undefined]
];
for(const [input,mode,kind,area] of commands)test(input,()=>{const x=u.intent(input);assert.equal(x?.mode,mode);assert.equal(x?.kind,kind);assert.equal(x?.area,area);});
test('takip bağlamı aynı kimliği, alanı, ölçümü korur',()=>{
 const x=u.intent('Peki geçen ay?',{id:'g1',kind:'dogalgaz',area:'ev',metric:'paid',ym:'2026-01'});
 assert.deepEqual(x,{mode:'query',id:'g1',kind:'dogalgaz',area:'ev',metric:'paid',ym:'2026-01',period:'previous',follow:true});
});
test('ödeme tarihi ile fatura dönemine bağlı kayıt ayrıdır',()=>{
 const b={id:'b',area:'ev',paid:{'2026-11':'t1','2026-12':'invalid'}};
 const data={tx:[{id:'t1',billId:'b',area:'ev',type:'gider',date:'2026-12-05',amount:132.35},{id:'invalid',billId:'other',area:'ev',type:'gider',date:'2026-12-05',amount:900},{id:'t2',billId:'b',area:'ev',type:'gider',date:'2026-11-03',amount:64.2},{id:'t3',billId:'b',area:'ofis',type:'gider',date:'2026-11-03',amount:999}]};
 assert.deepEqual(u.paid(data,b,'2026-11'),{count:1,cents:6420});
 assert.deepEqual(u.recordedBill(data,b,'2026-11'),{date:'2026-12-05',cents:13235});
 assert.equal(u.recordedBill(data,b,'2026-12'),null);
});
test('kısa takip cevapları',()=>{
 const f=u.followUp;
 assert.deepEqual([f('Ev olsun').area,f('evin').area,f('iş yeri').area,f('Ofis için').area,f('evet').area],['ev','ev','ofis','ofis',null]);
 assert.deepEqual([f('doğalgaz olsun').kind,f('doğalgazın').kind,f('internet').kind,f('şu olsun').kind],['dogalgaz','dogalgaz','internet',null]);
 assert.equal(f('vazgeç').cancel,true);assert.equal(f('iptal').cancel,true);assert.equal(f('evet').empty,true);
 assert.equal(f('ev doğalgazının numarasını değiştirmek istiyorum ama').area,null);
});
