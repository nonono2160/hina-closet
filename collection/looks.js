const PAGES = [
  {coordinateId:"bulk-black-girly-idol-20261206", no:"No.001", name:"ブラックガーリーアイドルコーデ",
   desc:"レースとフリルで上品な甘さをプラスした、大人かわいいアイドル風コーデ。",
   model:"images/look-01-model.webp"},
  {no:"No.002", name:"チェリーピンク上品コーデ",
   desc:"ファー襟ジャケットとチェックプリーツでまとめた、上品ガーリーコーデ。",
   model:"images/look-02-model.webp"},
  {coordinateId:"bulk-classical-maid-20261209", no:"No.003", name:"クラシカルメイドコーデ",
   desc:"白エプロンとフリルヘッドドレスの、クラシカルなメイド風コーデ。",
   model:"images/look-03-model.webp"},
];

// The hand-made cutouts take precedence over the matching closet coordinates.
// A closet photo is already a published model portrait, not its item list or catalog sheet.
function mergeLooks(coordinates) {
  const result = PAGES.map(p => ({...p, cutout:true}));
  const ids = new Set(result.map(p => p.coordinateId).filter(Boolean));
  const images = new Set(result.map(p => p.model));
  for (const row of coordinates) {
    if (!row || row.published === false || row.active === false ||
        typeof row.id !== 'string' || !row.id || ids.has(row.id) ||
        typeof row.img !== 'string' || !/^images\/coord-[a-z0-9-]+\.png$/i.test(row.img)) continue;
    const model = '../' + row.img;
    if (images.has(model)) continue;
    ids.add(row.id);
    images.add(model);
    result.push({
      coordinateId:row.id,
      no:'No.' + String(result.length + 1).padStart(3,'0'),
      name:typeof row.name === 'string' && row.name.trim() ? row.name : 'HINA CLOSET',
      desc:typeof row.description === 'string' ? row.description : '',
      model, cutout:false
    });
  }
  return result;
}
