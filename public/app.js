import { setupRTC } from './rtc.js';

const socket = io();
let rtc = null;
let localStream = null;
let started = false;

const $ = (id) => document.getElementById(id);
const log = (cls, text) => {
  const p = document.createElement('div');
  p.className = `msg ${cls}`;
  p.textContent = text;
  $('chatLog').appendChild(p);
  $('chatLog').scrollTop = $('chatLog').scrollHeight;
};

async function startMedia() {
  if (localStream) return localStream;
  // Constraints tuned for mobile
  const constraints = {
    audio: true,
    video: { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: 'user' }
  };
  localStream = await navigator.mediaDevices.getUserMedia(constraints);
  $('localVideo').srcObject = localStream;
  return localStream;
}

function setUI(active) {
  $('nextBtn').disabled = !active;
  $('micBtn').disabled = !active;
  $('camBtn').disabled = !active;
  $('endBtn').disabled = !active;
  $('chatInput').disabled = !active;
  $('sendBtn').disabled = !active;
}

async function connectAndFind() {
  const media = await startMedia();
  const config = await (await fetch('/config')).json();
  rtc = await setupRTC({
    socket,
    localVideo: $('localVideo'),
    remoteVideo: $('remoteVideo'),
    localStream: media,
    iceServers: config.iceServers
  });
  socket.emit('find');
}

$('startBtn').addEventListener('click', async () => {
  try {
    if (started) return;
    started = true;
    await connectAndFind();
    setUI(true);
    $('startBtn').disabled = true;
    log('sys', 'Looking for a partner...');
  } catch (e) {
    console.error(e);
    alert('Failed to start camera/mic. Please allow permissions and try again.');
  }
});

$('nextBtn').addEventListener('click', () => {
  if (rtc) rtc.resetPeer();
  socket.emit('next');
  log('sys', 'Connecting to a new partner...');
});
$('endBtn').addEventListener('click', () => {
  if (rtc) rtc.hangup();
  setUI(false);
  $('startBtn').disabled = false;
  started = false;
});

$('micBtn').addEventListener('click', () => {
  if (!localStream) return;
  const track = localStream.getAudioTracks()[0];
  if (!track) return;
  track.enabled = !track.enabled;
  $('micBtn').textContent = `Mic: ${track.enabled ? 'On' : 'Off'}`;
});
$('camBtn').addEventListener('click', () => {
  if (!localStream) return;
  const track = localStream.getVideoTracks()[0];
  if (!track) return;
  track.enabled = !track.enabled;
  $('camBtn').textContent = `Cam: ${track.enabled ? 'On' : 'Off'}`;
});

$('sendBtn').addEventListener('click', () => {
  const v = $('chatInput').value.trim();
  if (!v) return;
  socket.emit('message', v);
  log('me', v);
  $('chatInput').value = '';
});
$('chatInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') $('sendBtn').click();
});

// Socket events
socket.on('waiting', () => {
  log('sys', 'Waiting for a partner...');
});
socket.on('matched', ({ roomId, initiator }) => {
  log('sys', 'Partner found! Connecting...');
  rtc.start(initiator);
});
socket.on('signal', async (desc) => {
  await rtc.onSignal(desc);
});
socket.on('ice-candidate', async (candidate) => {
  await rtc.onRemoteIce(candidate);
});
socket.on('partner-left', () => {
  log('sys', 'Partner disconnected.');
  rtc.resetPeer();
});
socket.on('message', (text) => {
  log('', text);
});
