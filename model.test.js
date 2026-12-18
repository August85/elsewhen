import test from 'node:test'
import assert from 'node:assert/strict'
import {events} from './events.js'
import {measure,timeline,normalize} from './model.js'
test('scenario calculations preserve missing data and derive per capita',()=>{
 const row=[100,1000,75,95]
 assert.equal(measure(row,4,[0,20,0,0]),12)
 assert.equal(measure(row,3,[0,0,0,10]),100)
 assert.equal(measure([100,null],4),null)
 assert.equal(measure(row,1,[0,20,0,0],0),1000)
 assert.equal(measure(undefined,0),null)
})
test('timeline covers all curated premises',()=>{
 for(const event of events)for(const choice of event.options){
  const steps=timeline(event,choice)
  assert.equal(steps[0][1],choice[0])
  assert.ok(steps.every(([year,t])=>year>=event.year&&t))
  if(event.id<3)assert.equal(steps.at(-1)[0],2026)
 }
})
test('filter malformed coordinates and dates',()=>{
 const row={event:{value:'http://www.wikidata.org/entity/Q130861'},eventLabel:{value:'Battle of Kursk'},date:{value:'1943-01-01'},coord:{value:'Point(36.1 51.7)'}}
 assert.equal(normalize(row,'Conflict').year,1943)
 assert.equal(normalize({...row,coord:{value:'Point(1 91)'}},'Conflict'),undefined)
 assert.equal(normalize({...row,date:{value:'0800'}},'Conflict'),undefined)
})
