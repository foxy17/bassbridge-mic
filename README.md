# BassBridge website

The website of BassBridge, a Windows app that plays sound on several speakers at once and calibrates them with a
microphone. It lives at <https://foxy17.github.io/bassbridge-mic/>.

- `index.html`: the start page
- `mic/`: the microphone page, which a phone opens by scanning the code that BassBridge shows. Without a code it
  checks the microphone of the device it is on.

There is no server and no build step. GitHub Pages serves the files as they are.

## How the phone reaches the PC

The sound goes straight from the phone to the PC over WebRTC, encrypted. The code holds the PC's address on the local
network, a one-time password and the hash of the PC's certificate, all after the `#` of the address, which browsers do
not send to the website. That is everything a WebRTC answer would contain, so the page writes the PC's answer itself
and no signalling is needed. It is the same idea as
[WebRTC Direct in libp2p](https://github.com/libp2p/specs/blob/master/webrtc/webrtc-direct.md).

## Layout

- `js/landing/`: `stage.js` is the room with speakers to drag, `room.js` its acoustics, `waves.js` the shader,
  `motion.js` everything that moves while scrolling
- `js/mic/`: `invitation.js` reads the code, `link.js` connects to the PC, `microphone.js` records,
  `calibrate.js` and `check.js` are the two things the page can do
- `js/forward.js`: sends codes of older BassBridge versions on to `mic/`
- `vendor/`, `fonts/`: see [CREDITS.md](CREDITS.md)

## Work on it

    python -m http.server
    node --test tests/

The tests need Node 20 or later. `node tools/traces.mjs` draws the sound traces again.
