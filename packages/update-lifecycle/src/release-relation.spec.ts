import { describe, expect, it } from 'vitest'
import { releaseRelation } from './release-relation.js'

describe('release relation', () => {
  it('orders stable releases directionally', () => {
    expect(releaseRelation({ version: '0.94.0', channel: 'stable' }, { version: '0.95.0', channel: 'stable' }))
      .toMatchObject({ status: 'controller-behind', controllerBehind: true, remoteBehind: false })
    expect(releaseRelation({ version: '0.95.0', channel: 'stable' }, { version: '0.94.0', channel: 'stable' }))
      .toMatchObject({ status: 'remote-behind', controllerBehind: false, remoteBehind: true })
    expect(releaseRelation({ version: '0.95.0', channel: 'stable' }, { version: '0.95.0', channel: 'stable' }))
      .toMatchObject({ status: 'same', controllerBehind: false, remoteBehind: false })
  })

  it('keeps channel changes separate from update ordering', () => {
    expect(releaseRelation({ version: '0.95.0', channel: 'stable' }, { version: '0.95.0-beta.1', channel: 'beta' }))
      .toMatchObject({ status: 'channel-mismatch', channelMismatch: true })
  })

  it('never infers temporal order for dev builds', () => {
    expect(releaseRelation(
      { version: '0.95.0', channel: 'dev', commit: 'a'.repeat(40) },
      { version: '0.95.0', channel: 'dev', commit: 'b'.repeat(40) },
    )).toMatchObject({ status: 'different-dev-build' })
    expect(releaseRelation(
      { version: '0.95.0', channel: 'dev', commit: 'a'.repeat(40) },
      { version: '0.95.0', channel: 'dev', commit: 'a'.repeat(40) },
    )).toMatchObject({ status: 'same' })
  })

  it('reports unknown when identity is unavailable', () => {
    expect(releaseRelation(null, { version: '0.95.0', channel: 'stable' }))
      .toMatchObject({ status: 'unknown', controllerBehind: false, remoteBehind: false })
  })
})
