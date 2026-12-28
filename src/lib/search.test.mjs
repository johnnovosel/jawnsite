import { test } from 'node:test'
import assert from 'node:assert/strict'
import { matches } from './search.ts'

const potter = { title: 'Harry Potter', author: 'J. K. Rowling' }

test('matches', () => {
  assert.ok(matches(potter, 'jk rowling'))
  assert.ok(matches(potter, 'rowling potter'))
  assert.ok(matches({ title: "The Handmaid's Tale", author: 'Margaret Atwood' }, 'handmaid’s'))
  assert.ok(matches({ title: 'Les Misérables', author: 'Victor Hugo' }, 'miserables'))
  assert.ok(matches({ title: 'Emma', author: 'Jane Austen' }, 'émma'))
  assert.ok(matches(potter, '  '))
  assert.ok(!matches(potter, 'potter tolkien'))
})
