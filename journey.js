// A place in a chapter can be found again in the chronological index.
// The chapter ranges use dated event IDs, so new events also reach the reader.
export const chapters = [
  { title:'Early towns', period:'Before 879', start:'history-tilaurakot',
    name:'The traces we leave',
    opening:'Start at ground level. Where a town once stood, a line of holes can be the first sign of a wall.',
    scenes:[
      ['history-tilaurakot',null,'At the eastern gate','At the eastern gate of Tilaurakot, exposed brick walls flank the path.'],
      ['history-lumbini',null,'A record in stone','Where the walls survive as traces, a pillar still bears the words of a visitor.'],
    ] },
  { title:'Trade routes', period:'879 – 1482', start:'history-sambat',
    name:'Across the passes',
    opening:'A travelling book had to be light enough to carry. One way to make one was to write on long, narrow strips of palm leaf.',
    scenes:[
      ['history-sutra',null,'A book in the hand','The seven leaves shown here belong to a different manuscript, the Gandavyuha Sutra. Look for the paintings fitted between columns of text.','object-cma-133068'],
      ['history-sinja',null,'Bringing water home','Far to the west, follow a different thread of daily life. How did a crowded capital get its water?'],
      ['history-lo',null,'The walled city','Look down on Lo Manthang today and trace the boundary between the houses and the open land.'],
    ] },
  { title:'Valley courts', period:'1482 – 1767', start:'history-courts',
    name:'The makers of a square',
    opening:'Look closely at a palace square. A royal name gives us one part of its history. The stonemasons and carpenters left their own stories in the buildings.',
    scenes:[
      ['history-krishna',null,'Stories along a ledge','The photograph shows Patan Durbar Square in 2014, before the earthquake.'],
      ['history-nyatapola',null,'Five roofs above the square','Look for the five tiers of Nyatapola rising above Taumadhi Square.'],
    ] },
  { title:'A kingdom', period:'1768 – 1900', start:'history-valley',
    name:'A change of hands',
    opening:'Bhaktapur’s buildings outlasted the court that paid for them. The struggle for its streets was part of a much wider expansion.',
    scenes:[
      ['history-valley',null,'The last of three cities','Bhaktapur’s palace square today.'],
      ['history-muluki',null,'A place in the law','A change in the law could enter a household, shaping whom someone could marry or eat with.'],
    ] },
  { title:'New voices', period:'1901 – 1959', start:'history-newspaper',
    name:'A newspaper finds its readers',
    opening:'Imagine unfolding a newspaper in Kathmandu in 1901. Scan the columns on the first page. A reader who wanted the next issue would have to wait a week.',
    scenes:[
      ['history-newspaper',null,'The first issue','Zoom in to inspect the printed columns.'],
      ['history-photo',null,'A girl at her wheel','A quarter of a century later, turn to page three of the same paper.'],
      ['history-radio','broadcast','A voice in the room','Six decades after Radio Nepal began broadcasting, hundreds of FM stations were on air.'],
    ] },
  { title:'Public life', period:'1960 – 2006', start:'history-panchayat',
    name:'Who belongs here?',
    opening:'In the high mountains, villages and working trails became part of a national park. The lines on a new map ran through a landscape that people already called home.',
    scenes:[
      ['history-sagarmatha',null,'Life at altitude','Thame Gompa in the Khumbu region.','Q200513'],
      ['history-unesco',null,'Around the stupa','Boudhanath is one of the seven monument zones that make up the Kathmandu Valley World Heritage site.'],
      ['history-jana-andolan',null,'Taking to the streets','Look for the two raised hands. Student Durga Thapa was standing above a crowd in Asan, Kathmandu, on 9 April 1990.'],
      ['history-conflict',null,'Roads interrupted','Six years later a war began. In this photograph from 2003, a line of stones sends drivers back and forth across a road in western Nepal.'],
      ['history-peace',null,'Questions after the war','In the spring of 2007, a supporter carried a red flag at a rally in Kathmandu. Five months had passed since the signing of the peace accord.'],
    ] },
  { title:'A republic', period:'2007 – 2019', start:'history-mustang-paintings',
    name:'Making a future together',
    opening:'For the first time in generations, the country was about to decide how to govern itself without a king. The decision would come before the new rules.',
    scenes:[
      ['history-republic',null,'The first sitting','A newly elected assembly had a question to settle before it could write the constitution.'],
      ['Q19830062',null,'A street transformed','This photograph was taken the day after the earthquake. Between the piles of rubble, parts of the square still stand.'],
      ['history-restoration',null,'The hands that rebuild','Return to this 2014 view of Patan. A year after the picture was taken, the earthquake would put the skills of the valley’s stone carvers to the test.'],
    ] },
  { title:'Today', period:'2020 – 2026', start:'chron-durbar-school',
    name:'A changing country',
    opening:'Think of the lights that come on at dusk in Kathmandu. For the first time in 2024, electricity generated in Nepal also travelled through India to reach Bangladesh.',
    scenes:[
      ['chron-power-bangladesh',null,'Kathmandu after dark','A view from 2009, before cross-border exports began.'],
      ['chron-karki-interim','september','An interim government','Four days in September 2025'],
      ['chron-house-2026','election','The vote','Constituency winners under forty'],
      ['chron-kurtha-test',null,'A railway connection','A view of Janaki Mandir in Janakpur, one of the cities the proposed service would connect.'],
    ] },
]

export function historyDetail(r,{escape:e,link}) {
  const note=r.historyNote
  if(!note) return ''
  const cite=text=>e(text).replace(/\[(\d+)\]/g,(_,n)=>'<sup>'+link('['+n+']',note.sources[n-1].url)+'</sup>')
  return '<div class="eventEssay">'+note.text.split(/\n\n+/).map(p=>'<p>'+cite(p)+'</p>').join('')+
    '<h3>Dates in context</h3><ol class="eventDates">'+note.details.map(d=>'<li><strong>'+e(d.date)+'</strong><p>'+cite(d.text)+'</p></li>').join('')+
    '</ol><h3>Notes</h3><ol class="eventSources">'+note.sources.map(s=>'<li>'+link(s.label,s.url)+'</li>').join('')+'</ol></div>'
}
