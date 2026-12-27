// A direct WebRTC connection to the PC, without a server in between.
//
// Normally a server would pass this phone's offer to the PC and the PC's answer back. Here the
// invitation already holds all that the answer would say, and the PC needs nothing from the offer.

const TIMEOUT_MS = 8000;

const answer = ({ ip, port, password, certificateHash }) => [
  'v=0',
  'o=- 0 0 IN IP4 0.0.0.0',
  's=-',
  't=0 0',
  'a=ice-lite',
  'a=group:BUNDLE 0',
  `m=application ${port} UDP/DTLS/SCTP webrtc-datachannel`,
  `c=IN IP4 ${ip}`,
  'a=mid:0',
  'a=ice-ufrag:bass',
  `a=ice-pwd:${password}`,
  `a=fingerprint:sha-256 ${certificateHash}`,
  'a=setup:passive',
  'a=sctp-port:5000',
  'a=max-message-size:65536',
  `a=candidate:1 1 udp 2130706431 ${ip} ${port} typ host`,
  'a=end-of-candidates',
  '',
].join('\r\n');

function opened(channel) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS);
    channel.onopen = () => { clearTimeout(timer); resolve(); };
    channel.onclose = () => { clearTimeout(timer); reject(new Error('closed')); };
  });
}

/** Connects to the PC that made the invitation. */
export async function connect(invitation) {
  const peer = new RTCPeerConnection();
  const channel = peer.createDataChannel('sound');
  channel.binaryType = 'arraybuffer';
  try {
    await peer.setLocalDescription(await peer.createOffer());
    await peer.setRemoteDescription({ type: 'answer', sdp: answer(invitation) });
    await opened(channel);
  } catch (e) {
    peer.close();
    throw e;
  }
  return { peer, channel };
}

/** Passes on what the PC says until the connection ends. Resolves to whether the PC said goodbye. */
export function untilOver({ peer, channel }, onText) {
  return new Promise(resolve => {
    channel.onmessage = ({ data }) => {
      if (data === 'bye') resolve(true);
      else if (typeof data === 'string') onText(data);
    };
    channel.onclose = () => resolve(false);
    peer.onconnectionstatechange = () => {
      if (['failed', 'closed'].includes(peer.connectionState)) resolve(false);
    };
  });
}
