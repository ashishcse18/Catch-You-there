import React from 'react'
import { render, fireEvent } from '@testing-library/react-native'
import { canUpload, meters, nextDelay, liveNow } from '../src/model'
import { read, update } from '../src/store'
import { empty } from '../src/model'
import { Person, Button } from '../src/ui'

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
)
jest.mock('@expo/vector-icons', () => ({ Feather: 'Icon', MaterialCommunityIcons: 'OtherIcon' }))
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'Gradient' }))
jest.mock('../src/platform', () => ({ live: false }))
test('shows status, battery and opens the selected person', () => {
  const action = jest.fn(),
    p = { id: 'test', name: 'Device', battery: 82 }
  const ui = render(<Person p={p} act={action} />)
  expect(ui.getByText('Waiting for GPS')).toBeTruthy()
  expect(ui.getByText('82%')).toBeTruthy()
  fireEvent.press(ui.getByLabelText('View Device'))
  expect(action).toHaveBeenCalledTimes(1)
})
test('disabled confirmation cannot run', () => {
  const action = jest.fn()
  const ui = render(<Button title="Accept" act={action} disabled />)
  fireEvent.press(ui.getByLabelText('Accept'))
  expect(action).not.toHaveBeenCalled()
})
test('unconfigured launches have no account, device or location', () => {
  expect(read().data).toEqual(empty)
  expect(read().data.uid).toBe('')
  expect(read().data.devices).toHaveLength(0)
  expect(read().data.people).toHaveLength(0)
  expect(read().route).toBeUndefined()
})
test('offline actions cannot simulate success or add records', async () => {
  for (const op of ['redeem', 'sharing', 'sos', 'invite']) {
    await expect(update(op)).rejects.toThrow('Sign in')
    expect(read().data).toEqual(empty)
  }
})
test('on reconnect only recent fixes with current permission can be uploaded', () => {
  expect(canUpload(true, true, 10000, 20000)).toBe(true)
  expect(canUpload(false, true, 10000, 20000)).toBe(false)
  expect(canUpload(true, false, 10000, 20000)).toBe(false)
  expect(canUpload(true, true, 10000, 200000)).toBe(false)
})
test('background samples are throttled while stationary', () => {
  expect(nextDelay(0, 15)).toBe(60000)
  expect(nextDelay(8, 15)).toBe(15000)
  expect(liveNow({ id: 'test', name: 'Device' })).toBe(false)
  expect(meters({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })).toBeCloseTo(111195, -1)
})
