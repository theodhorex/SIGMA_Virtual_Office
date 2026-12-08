import { Room, RoomEvent, Track, type RemoteParticipant } from "livekit-client";

export interface ProximityMediaTarget {
  userId: string;
  volume: number;
}

/**
 * Pengelola sesi audio/video LiveKit pada kanvas kantor (/office).
 * Memastikan hanya rekan dalam jangkauan & zona sah yang di-subscribe dan diputar.
 */
export class OfficeMediaController {
  private room: Room | null = null;
  private activeRoomName: string | null = null;
  private audioElements = new Map<string, HTMLAudioElement>();

  async ensureConnected(params: {
    roomName: string;
    token: string | null;
    liveKitUrl: string | null;
    liveKitConfigured: boolean;
  }): Promise<boolean> {
    if (!params.liveKitConfigured || !params.token || !params.liveKitUrl) {
      return false;
    }

    if (this.room && this.activeRoomName === params.roomName) {
      return true;
    }

    await this.disconnect();

    const room = new Room({
      adaptiveStream: true,
      dynacast: true,
    });

    room.on(RoomEvent.TrackSubscribed, (track, _pub, participant) => {
      if (track.kind === Track.Kind.Audio) {
        const el = track.attach() as HTMLAudioElement;
        el.autoplay = true;
        document.body.appendChild(el);
        this.audioElements.set(participant.identity, el);
      }
    });

    room.on(RoomEvent.TrackUnsubscribed, (_track, _pub, participant) => {
      const el = this.audioElements.get(participant.identity);
      if (el) {
        el.remove();
        this.audioElements.delete(participant.identity);
      }
    });

    await room.connect(params.liveKitUrl, params.token, {
      autoSubscribe: false,
    });

    this.room = room;
    this.activeRoomName = params.roomName;
    return true;
  }

  async setLocalPublishState(micOn: boolean, camOn: boolean): Promise<void> {
    if (!this.room) return;
    await this.room.localParticipant.setMicrophoneEnabled(micOn).catch(() => {});
    await this.room.localParticipant.setCameraEnabled(camOn).catch(() => {});
  }

  syncProximitySubscriptions(targets: ProximityMediaTarget[]): void {
    if (!this.room) return;
    const volumeByIdentity = new Map<string, number>();
    for (const t of targets) {
      volumeByIdentity.set(`user:${t.userId}`, Math.max(0, Math.min(1, t.volume)));
    }

    for (const participant of this.room.remoteParticipants.values()) {
      const targetVolume = volumeByIdentity.get(participant.identity);
      const shouldSubscribe = targetVolume !== undefined;
      this.applyParticipantSubscription(participant, shouldSubscribe, targetVolume ?? 0);
    }
  }

  private applyParticipantSubscription(
    participant: RemoteParticipant,
    shouldSubscribe: boolean,
    volume: number,
  ): void {
    for (const pub of participant.trackPublications.values()) {
      if (pub.isSubscribed !== shouldSubscribe) {
        pub.setSubscribed(shouldSubscribe);
      }
    }
    const el = this.audioElements.get(participant.identity);
    if (el) {
      el.volume = shouldSubscribe ? volume : 0;
    }
  }

  async disconnect(): Promise<void> {
    for (const el of this.audioElements.values()) {
      el.remove();
    }
    this.audioElements.clear();
    if (this.room) {
      await this.room.disconnect().catch(() => {});
      this.room = null;
    }
    this.activeRoomName = null;
  }
}
