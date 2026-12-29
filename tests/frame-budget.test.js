import { test } from 'node:test'
import assert from 'node:assert/strict'
import { frameBudget } from '../src/frame-budget.js'

function clock() {
  const budget = frameBudget()
  let time = 0
  const steps = (frames,dt) => {
    let level
    for (let i=0;i<frames;i++) level = budget.sample(time+=dt)
    return level
  }
  budget.sample(time)
  return { ...budget, steps }
}

test('Un fotogramma lento isolato, i 120 Hz e il ritorno alla scheda non riducono la qualità', () => {
  const budget = clock()
  for (let i=0;i<5;i++) {
    assert.equal(budget.steps(25,16.7),0)
    assert.equal(budget.steps(1,110),0)
    assert.equal(budget.steps(80,8.33),0)
    assert.equal(budget.steps(1,12000),0)
  }
})

test('Il carico persistente riduce i dettagli per gradi e il recupero richiede stabilità', () => {
  const budget = clock()
  assert.equal(budget.steps(14,34),0)
  assert.equal(budget.steps(1,34),1)
  assert.equal(budget.steps(15,34),2)
  assert.equal(budget.steps(110,16.7),2)
  budget.reset()
  assert.equal(budget.steps(110,16.7),2)
  assert.equal(budget.steps(71,16.7),1)
  assert.equal(budget.steps(180,16.7),0)
})

test('Il recupero fallito allunga il periodo di attesa ed è indipendente per ogni scena', () => {
  const hero = clock(), worlds = clock()
  assert.equal(hero.steps(30,34),2)
  assert.equal(hero.steps(180,16.7),1)
  assert.equal(hero.steps(15,34),2)
  assert.equal(hero.steps(180,16.7),2)
  assert.equal(hero.steps(180,16.7),1)
  assert.equal(worlds.steps(180,16.7),0)
})
