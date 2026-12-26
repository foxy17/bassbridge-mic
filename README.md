# BassBridge microphone

The page a phone opens to become the microphone for BassBridge, a Windows app that plays sound on several speakers
at once and calibrates them.

Open it by scanning the code that BassBridge shows. There is no server: the page is a single static file, and the
sound goes straight from the phone to the PC over WebRTC, encrypted.

The code holds the PC's address on the local network, a one-time password and the hash of the PC's certificate, all
after the `#` of the address, which browsers do not send to the website. That is everything a WebRTC answer would
contain, so the page writes the PC's answer itself and no signalling is needed. It is the same idea as
[WebRTC Direct in libp2p](https://github.com/libp2p/specs/blob/master/webrtc/webrtc-direct.md).
