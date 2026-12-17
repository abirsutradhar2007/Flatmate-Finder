import assert from 'node:assert/strict'
import test from 'node:test'
import {
  calculateBudgetScore,
  calculateCompatibility,
  calculateLifestyleScore,
  calculateLocationScore,
} from '../src/services/matching.service.js'

const lifestyleProfile = {
  foodPreference: 'vegetarian',
  smoking: 'no',
  cleanliness: 'very_clean',
}

function withLifestyle(overrides) {
  return { ...lifestyleProfile, ...overrides }
}

test('budget scoring returns full compatibility for overlapping ranges', () => {
  assert.equal(calculateBudgetScore(
    { budgetMin: 700, budgetMax: 1200 },
    { budgetMin: 1000, budgetMax: 1500 },
  ), 100)
})

test('budget scoring normalizes and clamps non-overlapping ranges', () => {
  assert.equal(calculateBudgetScore(
    { budgetMin: 1000, budgetMax: 1500 },
    { budgetMin: 2000, budgetMax: 2500 },
  ), 75)
  assert.equal(calculateBudgetScore(
    { budgetMin: 100, budgetMax: 200 },
    { budgetMin: 5000, budgetMax: 6000 },
  ), 0)
})

test('location scoring matches normalized preferred locations and same city', () => {
  assert.equal(calculateLocationScore(
    { preferredLocations: [' Downtown '], city: 'New York' },
    { preferredLocations: ['downtown'], city: 'Boston' },
  ), 100)
  assert.equal(calculateLocationScore(
    { preferredLocations: ['Queens'], city: ' New York ' },
    { preferredLocations: ['Brooklyn'], city: 'new york' },
  ), 50)
  assert.equal(calculateLocationScore(
    { preferredLocations: ['Queens'], city: 'New York' },
    { preferredLocations: ['Brooklyn'], city: 'Boston' },
  ), 0)
})

test('food compatibility follows identical and no-preference rules', () => {
  assert.equal(calculateLifestyleScore(
    withLifestyle({ foodPreference: 'no_preference' }),
    withLifestyle({ foodPreference: 'vegan' }),
  ), 100)
  assert.equal(calculateLifestyleScore(
    withLifestyle({ foodPreference: 'vegetarian' }),
    withLifestyle({ foodPreference: 'vegan' }),
  ), 66.7)
})

test('smoking compatibility allows comfortable_with_smokers but not yes versus no', () => {
  assert.equal(calculateLifestyleScore(
    withLifestyle({ smoking: 'comfortable_with_smokers' }),
    withLifestyle({ smoking: 'yes' }),
  ), 100)
  assert.equal(calculateLifestyleScore(
    withLifestyle({ smoking: 'yes' }),
    withLifestyle({ smoking: 'no' }),
  ), 66.7)
})

test('cleanliness compatibility distinguishes identical, adjacent, and incompatible values', () => {
  assert.equal(calculateLifestyleScore(
    withLifestyle({ cleanliness: 'moderate' }),
    withLifestyle({ cleanliness: 'moderate' }),
  ), 100)
  assert.equal(calculateLifestyleScore(
    withLifestyle({ cleanliness: 'very_clean' }),
    withLifestyle({ cleanliness: 'moderate' }),
  ), 83.3)
  assert.equal(calculateLifestyleScore(
    withLifestyle({ cleanliness: 'very_clean' }),
    withLifestyle({ cleanliness: 'relaxed' }),
  ), 66.7)
})

test('compatibility includes weighted, rounded scores and explanations', () => {
  const result = calculateCompatibility(
    {
      budgetMin: 700,
      budgetMax: 1200,
      city: 'Toronto',
      preferredLocations: ['Midtown'],
      ...lifestyleProfile,
    },
    {
      budgetMin: 1000,
      budgetMax: 1400,
      city: 'Ottawa',
      preferredLocations: [' midtown '],
      ...lifestyleProfile,
    },
  )

  assert.deepEqual(
    [result.budgetScore, result.locationScore, result.lifestyleScore, result.totalScore],
    [100, 100, 100, 100],
  )
  assert.equal(typeof result.explanations.budget, 'string')
  assert.equal(typeof result.explanations.location, 'string')
  assert.equal(typeof result.explanations.lifestyle, 'string')
})
