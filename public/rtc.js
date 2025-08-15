export async function setupRTC({ socket, localVideo, remoteVideo, localStream, iceServers }) {
  let pc = null;
  let makingOffer = false;
  let ignoreOffer = false;

  function createPeer() {
    const pcLocal = new RTCPeerConnection({ iceServers });

    // Local media
    localStream.getTracks().forEach(t => pcLocal.addTrack(t, localStream));

    // Remote media
    pcLocal.addEventListener('track', (ev) => {
      if (ev.streams && ev.streams[0]) {
        remoteVideo.srcObject = ev.streams[0];
      } else {
        // Safari sometimes doesn't send streams in track event
        const inbound = new MediaStream();
        inbound.addTrack(ev.track);
        remoteVideo.srcObject = inbound;
      }
      // Try to play (iOS Safari needs this in a user gesture path; we already tapped Start)
      remoteVideo.play().catch(()=>{});
    });

    pcLocal.addEventListener('icecandidate', (ev) => {
      if (ev.candidate) socket.emit('ice-candidate', ev.candidate);
    });

    pcLocal.addEventListener('connectionstatechange', () => {
      // Could add UI updates here
      // console.log('PC state:', pcLocal.connectionState);
    });

    return pcLocal;
  }

  async function start(initiator) {
    pc = createPeer();
    if (initiator) {
      try {
        makingOffer = true;
        await pc.setLocalDescription();
        socket.emit('signal', pc.localDescription);
      } catch (err) {
        console.error(err);
      } finally {
        makingOffer = false;
      }
    }
  }

  async function onSignal(desc) {
    if (!pc) pc = createPeer();
    const readyForOffer =
      !makingOffer &&
      (pc.signalingState === 'stable' || pc.signalingState === 'have-local-offer');
    ignoreOffer = !readyForOffer && desc.type === 'offer';
    if (ignoreOffer) return;

    await pc.setRemoteDescription(desc);
    if (desc.type === 'offer') {
      await pc.setLocalDescription();
      socket.emit('signal', pc.localDescription);
    }
  }

  async function onRemoteIce(candidate) {
    try {
      if (!pc) pc = createPeer();
      await pc.addIceCandidate(candidate);
    } catch (e) {
      if (!ignoreOffer) throw e;
    }
  }

  function resetPeer() {
    if (pc) {
      pc.getSenders().forEach(s => { try { s.track && s.track.stop?.() } catch {} });
      pc.close();
    }
    pc = null;
  }

  function hangup() {
    resetPeer();
    // Stop local tracks
    localVideo.srcObject?.getTracks().forEach(t => t.stop());
    localVideo.srcObject = null;
    remoteVideo.srcObject = null;
  }

  return { start, onSignal, onRemoteIce, resetPeer, hangup };
}
