export const measures=['Population','GDP · current US$','Life expectancy · years','Urban share · %','GDP per person · US$']
export function measure(row,index,shock=[0,0,0,0],weight=1){
  const values=[0,1,2,3].map(i=>{
    if(row?.[i]==null)return null
    const change=shock[i]*weight
    return i<2?row[i]*(1+change/100):Math.max(0,Math.min(i===3?100:130,row[i]+change))
  })
  return index===4?(values[0]>0&&values[1]!=null?values[1]/values[0]:null):values[index]
}
const outcomes={
  Exploration:['Sponsors revise shipping routes and trade contracts.','New ports attract suppliers and capital.'],
  Conflict:['Commanders reconsider supply routes and alliances.','Local governments negotiate a new balance of power.'],
  Politics:['Officials test which agreements still hold.','Tax collection and representation become bargaining points.'],
  Environment:['Communities revise relief and rebuilding plans.','Migration patterns respond to the recovery.'],
  Science:['Research teams reconsider their priorities.','Resources move to competing technologies.'],
  Culture:['Organizers seek new patrons.','Regional networks gain influence.']
}
export function timeline(event,choice){
 const [a,b]=outcomes[event.type]
 const steps=[[event.year,choice[0]],[event.year+1,choice[1]||a],[event.year+10,choice[2]||b]]
 const today=[
 ['A maritime court in Kozhikode settles disputes in Malayalam, Arabic and Spanish. Its authority depends on Indian Ocean merchants limiting exclusive concessions to European crowns.','Northern fishing ports dominate Atlantic trade under treaties with Indigenous councils.'],
 ['After decades of occupation and resistance, survivors’ descendants seek restitution across a fractured Europe. Archives document genocide and forced labor.','A shorter war leaves more survivors able to testify at trials. Earlier railway reconstruction helps reopen trade across occupation zones.'],
 ['Without a Napoleonic sale of Louisiana, a multilingual republic on the Mississippi retains its own courts and trade treaties.','A Mediterranean customs pact grows out of French investment in coastal defense. Regional civil codes persist.']
 ][event.id]?.[event.options.indexOf(choice)]
 if(today)steps.push([2026,today])
 return steps
}
export function normalize(r,type){
 const field=k=>r[k]?.value||''
 const id=field('event').split('/').pop(), title=field('eventLabel')
 const year=Number(field('date').slice(0,4))
 const point=field('coord').match(/^Point\(([^ ]+)\s+([^ ]+)\)$/i)
 if(!point||!/^Q\d+$/.test(id)||!title||/^Q\d+$/.test(title)||!(year>=1000&&year<=2026))return
 const x=Number(point[1]),y=Number(point[2])
 if(!(Math.abs(x)<=180&&Math.abs(y)<=90))return
 const part=field('part').split('/').pop()
 return {id,title,type,x,y,year,place:field('countryLabel')||'Location on map',fact:field('eventDescription')||title+' · '+year,part:/^Q\d+$/.test(part)?part:null,source:'https://www.wikidata.org/wiki/'+id,options:[[type==='Environment'?'Early warnings limit the damage':type==='Conflict'?'Negotiations avert the conflict':'The event never takes place']]}
}
