import {
  compareVersions,
  isVersion,
  releaseChannelForVersion,
  type InstalledRelease,
  type ReleaseIdentity,
} from './release-policy.js'

/** Directional comparison between the invoking controller and a remote release.
 * The relation is presentation-neutral and never grants mutation authority. */
export type ReleaseRelationStatus =
  | 'same'
  | 'controller-behind'
  | 'remote-behind'
  | 'channel-mismatch'
  | 'different-dev-build'
  | 'unknown'

export interface ReleaseRelation {
  status: ReleaseRelationStatus
  controller: ReleaseIdentity | null
  remote: ReleaseIdentity | null
  controllerBehind: boolean
  remoteBehind: boolean
  channelMismatch: boolean
}

type ReleaseSubject = Pick<ReleaseIdentity, 'version'> & {
  channel: ReleaseIdentity['channel'] | InstalledRelease['channel']
  commit?: string
  artifactSha256?: string
}


function relation(
  status: ReleaseRelationStatus,
  controller: ReleaseSubject | null,
  remote: ReleaseSubject | null,
): ReleaseRelation {
  return {
    status,
    controller: controller && {
      version: controller.version,
      channel: controller.channel === 'stable' || controller.channel === 'beta' || controller.channel === 'dev'
        ? controller.channel : releaseChannelForVersion(controller.version) ?? 'dev',
      ...(controller.commit ? { commit: controller.commit } : {}),
      ...(controller.artifactSha256 ? { artifactSha256: controller.artifactSha256 } : {}),
    },
    remote: remote && {
      version: remote.version,
      channel: remote.channel === 'stable' || remote.channel === 'beta' || remote.channel === 'dev'
        ? remote.channel : releaseChannelForVersion(remote.version) ?? 'dev',
      ...(remote.commit ? { commit: remote.commit } : {}),
      ...(remote.artifactSha256 ? { artifactSha256: remote.artifactSha256 } : {}),
    },
    controllerBehind: status === 'controller-behind',
    remoteBehind: status === 'remote-behind',
    channelMismatch: status === 'channel-mismatch',
  }
}

/** Compare release identities without mutating either side.
 *
 * Stable/beta releases use SemVer precedence. Dev releases have no temporal
 * order, so only exact commit/artifact identity can establish sameness. A
 * channel mismatch is always explicit: it never becomes an implicit update. */
export function releaseRelation(
  controller: ReleaseSubject | null | undefined,
  remote: ReleaseSubject | null | undefined,
): ReleaseRelation {
  if (!controller || !remote) return relation('unknown', controller ?? null, remote ?? null)
  if (!isVersion(controller.version) || !isVersion(remote.version))
    return relation('unknown', controller, remote)

  const controllerChannel = controller.channel === 'stable' || controller.channel === 'beta' || controller.channel === 'dev'
    ? controller.channel
    : releaseChannelForVersion(controller.version)
  const remoteChannel = remote.channel === 'stable' || remote.channel === 'beta' || remote.channel === 'dev'
    ? remote.channel
    : releaseChannelForVersion(remote.version)
  if (!controllerChannel || !remoteChannel) return relation('unknown', controller, remote)
  if (controllerChannel !== remoteChannel)
    return relation('channel-mismatch', controller, remote)

  if (controllerChannel === 'dev') {
    const sameCommit = Boolean(controller.commit && remote.commit && controller.commit === remote.commit)
    const sameArtifact = Boolean(
      controller.artifactSha256
      && remote.artifactSha256
      && controller.artifactSha256 === remote.artifactSha256,
    )
    if (sameCommit || sameArtifact) return relation('same', controller, remote)
    if (!controller.commit && !controller.artifactSha256) return relation('unknown', controller, remote)
    if (!remote.commit && !remote.artifactSha256) return relation('unknown', controller, remote)
    return relation('different-dev-build', controller, remote)
  }

  const comparison = compareVersions(controller.version, remote.version)
  return relation(
    comparison > 0 ? 'remote-behind' : comparison < 0 ? 'controller-behind' : 'same',
    controller,
    remote,
  )
}
