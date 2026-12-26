// Each close-up is a position within the original open-access museum photograph.
export const selections=[
  ['met-78187','Bhairava','How did a gilded face become part of a festival in the streets of Kathmandu?',[
    [50,82,'The mouth','At Indra Jatra a tube through the mouth carried beer to devotees, who received it as a blessing.'],
    [49,44,'The third eye','The vertical eye above the brows marks this fierce form of Shiva. Look for the fine coils of the surrounding metalwork.'],
    [30,29,'The crown','Small skulls and curling snakes rise above the brow. Newar metalworkers used copper, gilding, paint and rock crystal.']]],
  ['cma-140439','Manjushri','A hand holds a sword hilt. A toe flexes. Look for the gestures that give this bronze figure its sense of concentration.',[
    [25,30,'Sword of wisdom','The raised hand grips a sword hilt. The blade represents wisdom cutting through ignorance.'],
    [51,78,'A pattern in bronze','Follow the fine spirals incised into the metal. They suggest patterned cloth draped over folded legs.']]],
  ['met-25590','A priest’s crown','Look through the openings in this copper crown to see how Newar metalworkers built a garden of lotus flowers.',[
    [50,22,'Above the panels','A tall finial rises over the crown. The complete object weighs just over 1.8 kilograms.'],
    [35,67,'Pierced copper','The metalworkers cut away fine sections of copper to leave a tracery of lotus stems between the medallions.']]],
  ['cma-455813','Inside the citadel','Two viewpoints meet on a single page of the Bhagavata Purana. Follow the painted rings of Naraka’s fortress.',[
    [83,51,'At the gate','Krishna and Satyabhama arrive on Garuda. The artist shows the concentric fortifications from overhead.'],
    [51,49,'Rooms within rings','At the centre, the artist turns the view so that we can look straight inside the buildings.']]],
  ['cma-94681','Temple earrings','Vishnu and Garuda appear in miniature on a pair of earrings made for a temple image.',[
    [27,52,'Vishnu and Garuda','Find the green figure of Vishnu. His mount Garuda has a coral body and wings of lapis lazuli.'],
    [74,52,'A second face','The reverse, hidden in this view, bears a protective face called a chepu. A sun and crescent moon appear above it.']]],
  ['met-749163','The makara ewer','A creature of the water curls out of a brass vessel. An inscription gives us the year and the donors’ names.',[
    [29,45,'A mythical spout','Follow the curve of the spout to find the makara, a mythical aquatic creature.'],
    [50,85,'A royal gift','An inscription at the foot records a gift in 1675 from King Jitamitra Malla of Bhaktapur and his brother Ugra Malla.']]]
]
const num=n=>String(n).padStart(2,'0')
export function objectNav(items,r,{escape:e,icon}){
  const i=items.indexOf(r)
  const prev=items[(i+items.length-1)%items.length],next=items[(i+1)%items.length]
  return `<div class="caseNav"><a href="#entry/${prev.id}" aria-label="Previous artifact, ${e(prev.title)}">${icon('arrow-left',17)}</a>
    <span>Object ${num(i+1)} of ${items.length}</span>
    <a href="#entry/${next.id}" aria-label="Next artifact, ${e(next.title)}">${icon('arrow-right',17)}</a></div>`
}
