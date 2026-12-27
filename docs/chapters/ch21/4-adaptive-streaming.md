---
title: "Adaptive streaming"
description: "Chapter 21, lesson 4 of System Design: From Zero to Advanced."
chapter: 21
lesson: 4
---

# Adaptive streaming

{{where}}

### Packaging HLS for real (runnable) { #s29 data-t=1527 }

Let’s package a real stream. Using FFmpeg, we took a twelve-second test video, and produced three renditions, at 5,000, 2,800, and 800 kilobits per second, cut into four-second segments, in the HLS format, HTTP live streaming, created by Apple. Here is the real master playlist that came out.

```{ .text }
$ ffmpeg -i source.mp4 … -b:v:0 5000k -b:v:1 2800k -b:v:2 800k -hls_time 4 …

# master.m3u8 (real output)
#EXT-X-STREAM-INF:BANDWIDTH=5640800,RESOLUTION=1920x1080,CODECS="avc1.640028,mp4a.40.2"
v0.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=3220800,RESOLUTION=1280x720,CODECS="avc1.64001f,mp4a.40.2"
v1.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=1020800,RESOLUTION=640x360,CODECS="avc1.64001e,mp4a.40.2"
v2.m3u8
# v2.m3u8:  #EXTINF:4.0, v2_000.ts   #EXTINF:4.0, v2_001.ts   …
# segment sizes: 1080p ≈ 2.6 MB · 720p ≈ 1.5 MB · 360p ≈ 0.46 MB (4 s each)
```

It lists each rendition: its total bandwidth, its resolution, its codecs, and the name of its own playlist. The player reads this first, and chooses. Each rendition’s playlist lists its segments: four seconds each, `v2_000.ts`, and so on. And the real segment sizes: about 2.6 megabytes per four seconds at 1080p, and under half a megabyte at 360p.

Notice: these are just ordinary files over plain HTTP, which is exactly why CDNs can cache video so well. The other main format, MPEG-DASH, works the same way.

### Choosing the segment length { #s30 data-t=1601 }

How long should segments be? Short segments, around two seconds, give a faster start and quicker quality switches, because the player reacts at every segment boundary. But they mean twice as many files, requests, and playlist entries as four-second segments, more load on CDNs and players. And compression is less efficient, because each segment must start with a keyframe, which is large.

<div class="slide sums"><p class="soft">Short segments (2 s): faster start and quicker quality switches</p><p>…but 2× more files, requests, and playlist entries than 4 s</p><p>…and less efficient compression (a keyframe at every segment start)</p><p class="key">Common choice: 4-6 s for video on demand; 2 s or partial segments for live</p></div>

A common choice is four to six seconds for video on demand, and two seconds, or partial segments, for low-latency live streaming. The example above used four.

### Adaptive bitrate: the player decides (runnable) { #s31 data-t=1645 }

With adaptive bitrate streaming, the player chooses the rendition for every segment, based on the network. This small simulation uses a simple rule: estimate a safe bandwidth, 70% of the measured throughput when the buffer of ready video is healthy, but only 50% when the buffer is low, and pick the highest rendition that fits. The real output.

```{ .text }
safe = kbps * 0.7 if buffer > 8 else kbps * 0.5     # careful when the buffer is low
choice = highest rendition with bitrate <= safe

# Output:
# seg 0: network  9000 kbps -> pick  720p (2800 kbps), buffer  6.8 s
# seg 2: network  7000 kbps -> pick  720p (2800 kbps), buffer 11.8 s
# seg 3: network  2600 kbps -> pick  360p (800 kbps),  buffer 14.6 s   ← train enters tunnel
# seg 5: network  2500 kbps -> pick  360p (800 kbps),  buffer 19.8 s
# seg 6: network  6000 kbps -> pick  720p (2800 kbps), buffer 21.9 s
# seg 7: network  9000 kbps -> pick 1080p (5000 kbps), buffer 23.7 s
```

At the start, with 9 megabits measured but a small buffer, the player cautiously picks 720p. When the network drops to about two and a half megabits, as if a train entered a tunnel, it switches down to 360p, and the video keeps playing: no spinning wheel. When the network recovers, it climbs back, reaching 1080p once the buffer is large.

Switching happens at segment boundaries, which is why every rendition places keyframes at exactly the same moments. Real players use more sophisticated algorithms, but the idea is the same: never stop playing.

{{simulation}}

### Live streaming and latency { #s32 data-t=1716 }

Live streaming adds a camera and an encoder in real time: the stream is sent to an ingest server, transcoded into the ladder on the fly, and packaged into segments as they happen. With standard segment sizes, the delay from the camera to the viewer’s screen, called glass-to-glass delay, is often 15 to 30 seconds.

<div class="slide wide"><table><thead><tr><th scope="col">Style</th><th scope="col">Glass-to-glass delay</th><th scope="col">How</th><th scope="col">Use</th></tr></thead><tbody><tr><td>Standard HLS/DASH</td><td>15-30 s</td><td>4-6 s segments, buffered</td><td>Big broadcasts</td></tr><tr><td>Low-latency HLS / DASH</td><td>2–5 s</td><td>Partial segments, pushed sooner</td><td>Sports, live classes</td></tr><tr><td>WebRTC</td><td>&lt; 1 s</td><td>Real-time media (Ch 20)</td><td>Calls, auctions, interactive</td></tr></tbody></table></div>

Low-latency versions of HLS and DASH publish partial segments sooner, reaching two to five seconds, good for sports and live classes. And WebRTC, from [Chapter 20](../ch20/index.md), gets under one second, for calls, live auctions, and interactive events, but scales less easily to millions of viewers. Choose the latency you need, because lower latency costs more and is less forgiving of bad networks.

### Protecting paid content { #s33 data-t=1773 }

For paid content, we must stop people sharing links. Signed URLs or tokens include an expiry time and a signature, created with a secret, just like the tokens in [Chapter 19](../ch19/index.md). The edge verifies them before serving any segment, so a shared link stops working within minutes. Segments can also be encrypted, with the key served only to users entitled to watch.

<div class="slide sides"><div><b>Signed URLs and tokens</b><ul><li>…/seg_005.ts?exp=1730650000&amp;sig=9f2c…</li><li>Edge verifies signature + expiry; links stop working quickly</li></ul></div><div><b>Encryption of segments</b><ul><li>Segments encrypted (e.g. AES); key served only to entitled users</li><li>Copying the files alone is useless</li></ul></div><div><b>DRM</b><ul><li>Widevine, FairPlay, PlayReady: device-protected keys</li><li>Required by many film studios; adds license servers and cost</li></ul></div></div>

Copying the files alone is then useless. And for premium films, studios usually require DRM, digital rights management, such as Widevine, FairPlay, and PlayReady, where the decryption keys are protected by the device itself. It adds license servers and cost. An online course might use signed URLs and encryption; a film service needs full DRM.

### Quick check

{{ask 21/4}}
