import React from 'react'
import { render, fireEvent } from '@testing-library/react-native'
import { canUpload, meters, nextDelay, liveNow } from '../src/model'
import { example, simulate } from '../src/demo'
import { Person, Button } from '../src/ui'

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
)
jest.mock('@expo/vector-icons', () => ({ Feather: 'Icon', MaterialCommunityIcons: 'OtherIcon' }))
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'Gradient' }))
jest.mock('../src/platform', () => ({ live: false }))
test('shows status, battery and opens the selected person', () => {
  const action = jest.fn(),
    p = example().people[0]
  const ui = render(<Person p={p} act={action} />)
  expect(ui.getByText('At work')).toBeTruthy()
  expect(ui.getByText('82%')).toBeTruthy()
  fireEvent.press(ui.getByLabelText('View Emma Wilson'))
  expect(action).toHaveBeenCalledTimes(1)
})
test('disabled confirmation cannot run', () => {
  const action = jest.fn()
  const ui = render(<Button title="Accept" act={action} disabled />)
  fireEvent.press(ui.getByLabelText('Accept'))
  expect(action).not.toHaveBeenCalled()
})
test('disabling clears access and reactivation never restores old viewers', () => {
  const off = simulate(example(), 'sharing', { active: false })
  expect(off.viewers).toHaveLength(0)
  expect(off.devices[0].lat).toBeUndefined()
  expect(simulate(off, 'sharing', { active: true }).viewers).toHaveLength(0)
})
test('pausing retains consent without keeping a visible fix', () => {
  const paused = simulate(example(), 'pause', {})
  expect(paused.viewers).toHaveLength(2)
  expect(paused.devices[0].lat).toBeUndefined()
  expect(simulate(paused, 'resume', {}).devices[0].paused).toBe(false)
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
  expect(liveNow(example().people[2])).toBe(false)
  expect(meters({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })).toBeCloseTo(111195, -1)
})
