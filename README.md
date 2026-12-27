![BassBridge: every speaker you own, playing as one](img/banner.jpg)

My monitor speakers have good stereo and hardly any bass. My Echo Dot has plenty of bass.
Windows only lets me pick one of the two.

BassBridge is a small Windows app that uses both. It plays your PC's sound on several speakers at once and lets you
decide what each one does: this pair plays the music, that one takes the bass. Games, films and browser tabs need no
changes, because Windows just sees another speaker.

**[See how it works](https://foxy17.github.io/bassbridge-mic/)** or
**[test your microphone](https://foxy17.github.io/bassbridge-mic/mic/)**

![The BassBridge window: a room seen from above, with a dot for each speaker](img/app.webp)

## Making them play together

Bluetooth speakers play late, and a speaker near you drowns out one across the room. Put a microphone where you sit and
press **Calibrate with mic**. BassBridge plays a few test sounds on each speaker, hears how loud and how late each one is, and
corrects both. Then it plays them all again to check.

To test it, we hid a delay of 120 ms in one speaker and ran the calibration 18 times. It was never off by more than
0.1 ms. That was over a virtual audio cable, so there was no room noise to deal with.

No microphone? Use your phone. Scan the code BassBridge shows, tap once, and put the phone where your head would be.
There is no app to install, but the phone has to be on the same Wi-Fi as the PC.

## Can I get it?

Not yet. There is no download so far. This repository is the website and the page your phone opens.

## Where the sound goes

From your phone straight to your PC, encrypted. This website never receives it, and BassBridge doesn't save it.

There is no server in between, which takes a small trick. Two devices usually need one to introduce them before they
can talk over WebRTC. Here the code you scan does that: it holds the PC's address on your network, a one-time password
and the hash of the PC's certificate. With those the page can write the PC's half of the introduction itself. They
come after the `#` in the address, a part browsers don't send to websites.
[WebRTC Direct in libp2p](https://github.com/libp2p/specs/blob/master/webrtc/webrtc-direct.md) works on the same idea.

## Working on the site

It is plain HTML, CSS and JavaScript with no build step. GitHub Pages serves the files as they are.

    python -m http.server
    node --test tests/

The tests need Node 20 or later.

| Where | What |
| --- | --- |
| `index.html`, `js/landing/` | The start page. `stage.js` is the room with speakers to drag, `room.js` its acoustics, `waves.js` the shader, `motion.js` whatever moves while you scroll. |
| `mic/`, `js/mic/` | The page your phone opens. `invitation.js` reads the code, `link.js` connects to the PC, `microphone.js` records. Without a code the page checks the microphone of the device it is on. |
| `js/forward.js` | Sends codes from older BassBridge versions on to `mic/`. |
| `tools/traces.mjs` | Draws the sound traces on the start page. |

Fonts, pictures and libraries are credited in [CREDITS.md](CREDITS.md).
