import assert from 'node:assert/strict'
import test from 'node:test'
import mongoose from 'mongoose'
import Connection from '../src/models/connection.model.js'
import UserProfile from '../src/models/userProfile.model.js'
import { updateProfileAvailability } from '../src/services/availability.service.js'

function profileQuery(profile) {
  return {
    session() {
      return this
    },
    then(resolve, reject) {
      return Promise.resolve(profile).then(resolve, reject)
    },
  }
}

function mockTransaction(t, profile, connectionStates) {
  t.mock.method(mongoose, 'startSession', async () => ({
    async withTransaction(callback) {
      return callback()
    },
    async endSession() {},
  }))
  t.mock.method(UserProfile, 'findOne', () => profileQuery(profile))
  t.mock.method(Connection, 'exists', (filter) => ({
    session() {
      return this
    },
    then(resolve, reject) {
      const exists = connectionStates.some((connection) => connection.status === filter.status)
      return Promise.resolve(exists ? { _id: 'pending-connection' } : null)
        .then(resolve, reject)
    },
  }))
  t.mock.method(Connection, 'updateMany', async (filter, update) => {
    assert.equal(filter.status, 'pending')
    assert.deepEqual(filter.$or, [
      { senderUid: 'viewer' },
      { receiverUid: 'viewer' },
    ])
    let modifiedCount = 0
    for (const connection of connectionStates) {
      if (connection.status === filter.status) {
        connection.status = update.$set.status
        modifiedCount += 1
      }
    }
    return { modifiedCount }
  })
}

test('availability transitions cancel pending requests but preserve accepted connections', async (t) => {
  const profile = {
    availabilityStatus: 'active',
    async save() {
      return this
    },
  }
  const connections = [
    { status: 'pending' },
    { status: 'accepted', conversationId: 'existing-conversation' },
  ]
  mockTransaction(t, profile, connections)

  const paused = await updateProfileAvailability('viewer', 'paused')
  assert.equal(paused.availabilityStatus, 'paused')
  assert.deepEqual(connections.map(({ status }) => status), ['cancelled', 'accepted'])
  assert.equal(connections[1].conversationId, 'existing-conversation')

  const reactivated = await updateProfileAvailability('viewer', 'active')
  assert.equal(reactivated.availabilityStatus, 'active')
  assert.deepEqual(connections.map(({ status }) => status), ['cancelled', 'accepted'])

  connections.push({ status: 'pending' })
  const found = await updateProfileAvailability('viewer', 'found')
  assert.equal(found.availabilityStatus, 'found')
  assert.deepEqual(connections.map(({ status }) => status), [
    'cancelled',
    'accepted',
    'cancelled',
  ])
  assert.equal(connections[1].conversationId, 'existing-conversation')

  const restored = await updateProfileAvailability('viewer', 'active')
  assert.equal(restored.availabilityStatus, 'active')
  assert.deepEqual(connections.map(({ status }) => status), [
    'cancelled',
    'accepted',
    'cancelled',
  ])
})

test('an unchanged availability status does not write the profile or connections', async (t) => {
  const profile = {
    availabilityStatus: 'paused',
    async save() {
      throw new Error('Profile should not be saved')
    },
  }
  t.mock.method(mongoose, 'startSession', async () => ({
    async withTransaction(callback) {
      return callback()
    },
    async endSession() {},
  }))
  t.mock.method(UserProfile, 'findOne', () => profileQuery(profile))
  t.mock.method(Connection, 'exists', () => ({
    session() {
      return this
    },
    then(resolve, reject) {
      return Promise.resolve(null).then(resolve, reject)
    },
  }))
  t.mock.method(Connection, 'updateMany', async () => {
    throw new Error('Connections should not be updated')
  })

  const result = await updateProfileAvailability('viewer', 'paused')
  assert.equal(result.availabilityStatus, 'paused')
  assert.equal(result.cancelledRequests, 0)
})

test('an unchanged inactive status reconciles any pending requests left behind', async (t) => {
  const profile = {
    availabilityStatus: 'found',
    async save() {
      throw new Error('Profile should not be saved')
    },
  }
  const connections = [
    { status: 'pending' },
    { status: 'accepted', conversationId: 'existing-conversation' },
  ]
  mockTransaction(t, profile, connections)

  const result = await updateProfileAvailability('viewer', 'found')

  assert.equal(result.availabilityStatus, 'found')
  assert.equal(result.cancelledRequests, 1)
  assert.deepEqual(connections.map(({ status }) => status), ['cancelled', 'accepted'])
  assert.equal(connections[1].conversationId, 'existing-conversation')
})

test('standalone Mongo fallback compensates partial cancellations and profile updates', async (t) => {
  const unsupportedTransaction = Object.assign(
    new Error('Transaction numbers are only allowed on a replica set member or mongos'),
    { code: 20 },
  )
  const profile = { availabilityStatus: 'active' }
  const connections = new Map([
    ['pending-1', 'pending'],
    ['pending-2', 'pending'],
    ['accepted-1', 'accepted'],
  ])

  t.mock.method(mongoose, 'startSession', async () => ({
    async withTransaction() {
      throw unsupportedTransaction
    },
    async endSession() {},
  }))
  t.mock.method(UserProfile, 'findOne', async () => profile)
  t.mock.method(UserProfile, 'findOneAndUpdate', async (_filter, update) => {
    profile.availabilityStatus = update.$set.availabilityStatus
    return profile
  })
  t.mock.method(Connection, 'find', (filter) => {
    assert.equal(filter.status, 'pending')
    return {
      select() {
        return this
      },
      async lean() {
        return [{ _id: 'pending-1' }, { _id: 'pending-2' }]
      },
    }
  })
  let failedCancellation = false
  t.mock.method(Connection, 'findOneAndUpdate', async (filter, update) => {
    const id = filter._id
    if (update.$set.status === 'cancelled' && id === 'pending-2' && !failedCancellation) {
      failedCancellation = true
      throw new Error('Simulated connection update failure')
    }
    if (connections.get(id) !== filter.status) {
      return null
    }
    connections.set(id, update.$set.status)
    return { _id: id }
  })

  await assert.rejects(
    updateProfileAvailability('viewer', 'paused'),
    /Simulated connection update failure/,
  )
  assert.equal(profile.availabilityStatus, 'active')
  assert.equal(connections.get('pending-1'), 'pending')
  assert.equal(connections.get('pending-2'), 'pending')
  assert.equal(connections.get('accepted-1'), 'accepted')
})
