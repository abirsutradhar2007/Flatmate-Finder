import assert from 'node:assert/strict'
import test from 'node:test'
import UserProfile from '../src/models/userProfile.model.js'
import {
  createProfileSchema,
  updateProfileSchema,
} from '../src/schemas/profile.schema.js'
import {
  createProfile,
  getProfile,
  updateProfile,
} from '../src/services/profile.service.js'

const validProfile = {
  name: '  Sam Rivera ',
  age: 28,
  occupation: '  Designer  ',
  city: '  New York ',
  preferredLocations: [' Brooklyn ', 'brooklyn', ' QUEENS '],
  budgetMin: 800,
  budgetMax: 1200,
  foodPreference: 'vegetarian',
  smoking: 'no',
  cleanliness: 'moderate',
  moveInDate: '2027-01-15',
}

test('create profile validates and normalizes profile fields', () => {
  const result = createProfileSchema.safeParse(validProfile)

  assert.equal(result.success, true)
  assert.equal(result.data.name, 'Sam Rivera')
  assert.equal(result.data.occupation, 'Designer')
  assert.equal(result.data.city, 'new york')
  assert.deepEqual(result.data.preferredLocations, ['brooklyn', 'queens'])
  assert.ok(result.data.moveInDate instanceof Date)
})

test('create profile rejects invalid age, budgets, enums, and client IDs', () => {
  for (const invalid of [
    { ...validProfile, age: 17 },
    { ...validProfile, budgetMin: 1300, budgetMax: 1200 },
    { ...validProfile, foodPreference: 'anything' },
    { ...validProfile, _id: 'client-id' },
  ]) {
    assert.equal(createProfileSchema.safeParse(invalid).success, false)
  }
})

test('update profile rejects empty and protected field updates', () => {
  assert.equal(updateProfileSchema.safeParse({}).success, false)
  assert.equal(updateProfileSchema.safeParse({ firebaseUid: 'uid' }).success, false)
  assert.equal(updateProfileSchema.safeParse({ availabilityStatus: 'paused' }).success, false)
  assert.equal(updateProfileSchema.safeParse({ updatedAt: '2027-01-01' }).success, false)
})

test('update profile allows partial updates but checks complete supplied budget ranges', () => {
  assert.deepEqual(updateProfileSchema.parse({ city: '  TORONTO ' }), { city: 'toronto' })
  assert.equal(updateProfileSchema.safeParse({
    budgetMin: 1000,
    budgetMax: 900,
  }).success, false)
})

test('profile photoUrl accepts valid image data URLs, https URLs, and null while rejecting unsafe values', () => {
  const validDataUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
  assert.deepEqual(updateProfileSchema.parse({ photoUrl: validDataUrl }), { photoUrl: validDataUrl })
  assert.deepEqual(updateProfileSchema.parse({ photoUrl: 'https://example.com/avatar.jpg' }), {
    photoUrl: 'https://example.com/avatar.jpg',
  })
  assert.deepEqual(updateProfileSchema.parse({ photoUrl: null }), { photoUrl: null })

  for (const invalidPhoto of [
    'javascript:alert(1)',
    'http://example.com/avatar.jpg',
    'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
    'data:image/jpeg;base64,not valid base64!!!',
    `data:image/jpeg;base64,${'A'.repeat(350_000)}`,
  ]) {
    assert.equal(updateProfileSchema.safeParse({ photoUrl: invalidPhoto }).success, false)
  }
})

test('profile service creates a profile and rejects duplicate creation', async (t) => {
  let lookupCount = 0
  t.mock.method(UserProfile, 'findOne', async () => {
    lookupCount += 1
    return lookupCount === 1 ? null : { firebaseUid: 'firebase-user-1' }
  })
  t.mock.method(UserProfile.prototype, 'save', async function save() {
    return this
  })

  const created = await createProfile('firebase-user-1', validProfile)
  assert.equal(created.firebaseUid, 'firebase-user-1')

  await assert.rejects(
    createProfile('firebase-user-1', validProfile),
    (error) => error.statusCode === 409,
  )
})

test('profile service returns 404 when no profile exists', async (t) => {
  t.mock.method(UserProfile, 'findOne', async () => null)
  await assert.rejects(
    getProfile('missing-user'),
    (error) => error.statusCode === 404,
  )
})

test('profile service retrieves the authenticated user profile', async (t) => {
  const profile = { firebaseUid: 'firebase-user-1' }
  t.mock.method(UserProfile, 'findOne', async () => profile)

  assert.equal(await getProfile('firebase-user-1'), profile)
})

test('profile service applies partial updates and checks merged budgets', async (t) => {
  const profile = {
    budgetMin: 800,
    budgetMax: 1200,
    name: 'Sam',
    set(updates) {
      Object.assign(this, updates)
    },
    async save() {
      return this
    },
  }
  t.mock.method(UserProfile, 'findOne', async () => profile)

  const updated = await updateProfile('firebase-user-1', { name: 'Samuel' })
  assert.equal(updated.name, 'Samuel')

  await assert.rejects(
    updateProfile('firebase-user-1', { budgetMax: 700 }),
    (error) => error.statusCode === 400,
  )
})
